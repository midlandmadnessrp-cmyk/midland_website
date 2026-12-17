import { NextResponse, type NextRequest } from "next/server";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db, dbReady, json } from "@/lib/db";
import { getSession, isSameOrigin } from "@/lib/session";
import { getCharacters, normalisePlate, PLATE_RE } from "@/lib/qbox";
import { notifyBridge } from "@/lib/fivem";
import { isDemo } from "@/lib/demo";

type Body = {
  itemId?: string;
  citizenid?: string;
  /** Client-generated id so a double tap / retry can never charge twice. */
  key?: string;
  /** Custom plate items: which owned vehicle, and the new plate text. */
  vehicleId?: number;
  plate?: string;
};

class RedeemError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

async function one<T extends RowDataPacket>(conn: PoolConnection, sql: string, params: unknown[]) {
  const [rows] = await conn.query<T[]>(sql, params);
  return rows[0];
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("Bad origin", 403);
  const session = await getSession();
  if (!session) return fail("Log in with Cfx.re to redeem.", 401);
  if (!dbReady()) return fail("The VIP store isn't connected to the city yet.", 503);

  const body = (await req.json().catch(() => ({}))) as Body;
  if (!body.itemId || !body.citizenid || !body.key || !/^[\w-]{8,64}$/.test(body.key)) return fail("Invalid request.");

  const characters = await getCharacters(session.id);
  if (!characters.some((c) => c.citizenid === body.citizenid)) return fail("That character isn't on your account.", 403);
  if (isDemo()) return NextResponse.json({ ok: true, redemptionId: 0, balance: 0, delivery: "delivered" });

  const conn = await db().getConnection();
  let redemptionId = 0;
  let balance = 0;

  try {
    await conn.beginTransaction();

    const item = await one<RowDataPacket>(conn, "SELECT * FROM mmrp_vip_items WHERE id = ? AND active = 1 FOR UPDATE", [body.itemId]);
    if (!item) throw new RedeemError("That item isn't available any more.", 404);
    const price = Number(item.price);
    const payload = json<{ type?: string }>(item.payload, {});

    if (item.stock != null && Number(item.stock) <= 0) throw new RedeemError("Sold out.", 409);

    if (item.per_player_limit != null) {
      const used = await one<RowDataPacket>(
        conn,
        "SELECT COUNT(*) AS n FROM mmrp_vip_redemptions WHERE fivem_id = ? AND item_id = ? AND status <> 'refunded'",
        [session.id, item.id],
      );
      if (Number(used?.n) >= Number(item.per_player_limit)) throw new RedeemError("You've already redeemed the maximum for this item.", 409);
    }

    let input: object | null = null;
    if (payload.type === "plate") {
      const plate = normalisePlate(body.plate ?? "");
      if (!PLATE_RE.test(plate)) throw new RedeemError("Plates are 1–8 letters, numbers or spaces.");
      const vehicle = await one<RowDataPacket>(conn, "SELECT id, plate, state FROM player_vehicles WHERE id = ? AND citizenid = ?", [
        Number(body.vehicleId),
        body.citizenid,
      ]);
      if (!vehicle) throw new RedeemError("Pick one of this character's vehicles.");
      if (Number(vehicle.state) !== 1) throw new RedeemError("Store the vehicle in a garage before changing its plate.", 409);
      const taken = await one<RowDataPacket>(
        conn,
        `SELECT 1 AS t FROM player_vehicles WHERE plate = ?
         UNION SELECT 1 FROM mmrp_vip_redemptions WHERE status IN ('pending','processing') AND JSON_UNQUOTE(JSON_EXTRACT(input, '$.plate')) = ?
         LIMIT 1`,
        [plate, plate],
      );
      if (taken) throw new RedeemError("That plate is already taken.", 409);
      input = { vehicleId: Number(vehicle.id), oldPlate: String(vehicle.plate).trim(), plate };
    }

    await conn.query("INSERT IGNORE INTO mmrp_coin_wallets (fivem_id, balance) VALUES (?, 0)", [session.id]);
    const wallet = await one<RowDataPacket>(conn, "SELECT balance FROM mmrp_coin_wallets WHERE fivem_id = ? FOR UPDATE", [session.id]);
    const current = Number(wallet?.balance) || 0;
    if (current < price) throw new RedeemError(`You need ${price - current} more coins for this.`, 402);
    balance = current - price;

    await conn.query("UPDATE mmrp_coin_wallets SET balance = ? WHERE fivem_id = ?", [balance, session.id]);

    const [order] = await conn.query<ResultSetHeader>(
      `INSERT INTO mmrp_vip_redemptions (fivem_id, citizenid, item_id, item_name, price, payload, input, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [session.id, body.citizenid, item.id, item.name, price, JSON.stringify(payload), input ? JSON.stringify(input) : null],
    );
    redemptionId = order.insertId;

    await conn.query(
      `INSERT INTO mmrp_coin_ledger (fivem_id, delta, balance_after, reason, reference, citizenid, redemption_id, note)
       VALUES (?, ?, ?, 'redeem', ?, ?, ?, ?)`,
      [session.id, -price, balance, `redeem:${session.id}:${body.key}`, body.citizenid, redemptionId, item.name],
    );

    if (item.stock != null) await conn.query("UPDATE mmrp_vip_items SET stock = stock - 1 WHERE id = ?", [item.id]);

    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => {});
    if (err instanceof RedeemError) return fail(err.message, err.status);
    if ((err as { code?: string }).code === "ER_DUP_ENTRY") return fail("That order was already placed.", 409);
    console.error("[vip/redeem]", err);
    return fail("Something went wrong. You have not been charged.", 500);
  } finally {
    conn.release();
  }

  // "refunded" means the bridge couldn't deliver and already put the coins back.
  const delivery = await notifyBridge(redemptionId);
  return NextResponse.json({ ok: true, redemptionId, balance, delivery });
}
