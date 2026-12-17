--[[
    mmrp_app_bridge
    Delivers VIP store orders placed on the website, credits Server Coins bought on Tebex,
    and links Cfx.re accounts to Rockstar licences so the website can find characters.

    server.cfg:
        set mmrp_bridge_secret "same value as FIVEM_BRIDGE_SECRET on the website"
        set mmrp_bridge_poll 60                         # seconds between queue checks
        set mmrp_bridge_default_garage "pillboxgarage"  # where coin-store vehicles are parked
        ensure mmrp_app_bridge

    Webhook: POST http://SERVER_IP:30120/mmrp_app_bridge/deliver
             X-API-Secret: <secret>   body: { "redemptionId": 123 }
]]

local SECRET = GetConvar('mmrp_bridge_secret', '')
local POLL_SECONDS = math.max(GetConvarInt('mmrp_bridge_poll', 60), 10)
local DEFAULT_GARAGE = GetConvar('mmrp_bridge_default_garage', 'pillboxgarage')

local function log(msg, ...)
    print(('^2[mmrp_app_bridge]^7 ' .. msg):format(...))
end

local function warn(msg, ...)
    print(('^1[mmrp_app_bridge]^7 ' .. msg):format(...))
end

if #SECRET < 24 then
    warn('mmrp_bridge_secret is missing or shorter than 24 characters. The website webhook is disabled; orders are still delivered by the queue poll.')
end

-- Constant-time compare so the secret can't be guessed byte by byte from response timings.
local function safeEquals(a, b)
    if type(a) ~= 'string' or type(b) ~= 'string' or #a ~= #b then return false end
    local diff = 0
    for i = 1, #a do
        diff = diff | (a:byte(i) ~ b:byte(i))
    end
    return diff == 0
end

---------------------------------------------------------------------------
-- Account linking (Cfx.re id -> license / license2)
---------------------------------------------------------------------------

local function linkPlayer(src)
    local fivem = GetPlayerIdentifierByType(src, 'fivem')
    if not fivem then return end

    MySQL.insert([[
        INSERT INTO mmrp_app_links (fivem_id, license, license2, discord, name) VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            license  = COALESCE(VALUES(license), license),
            license2 = COALESCE(VALUES(license2), license2),
            discord  = COALESCE(VALUES(discord), discord),
            name     = VALUES(name)
    ]], {
        fivem:gsub('^fivem:', ''),
        GetPlayerIdentifierByType(src, 'license'),
        GetPlayerIdentifierByType(src, 'license2'),
        GetPlayerIdentifierByType(src, 'discord'),
        GetPlayerName(src),
    })
end

AddEventHandler('playerJoining', function()
    linkPlayer(source)
end)

---------------------------------------------------------------------------
-- Helpers
---------------------------------------------------------------------------

local function onlinePlayer(citizenid)
    local ok, player = pcall(function()
        return exports.qbx_core:GetPlayerByCitizenId(citizenid)
    end)
    return ok and player or nil
end

local function notify(player, text, kind)
    if not player then return end
    pcall(function()
        exports.qbx_core:Notify(player.PlayerData.source, text, kind or 'success', 7500)
    end)
end

local function sourceForFivemId(fivemId)
    for _, src in ipairs(GetPlayers()) do
        if GetPlayerIdentifierByType(src, 'fivem') == 'fivem:' .. fivemId then
            return tonumber(src)
        end
    end
end

---------------------------------------------------------------------------
-- Delivery handlers
-- Return true when delivered, 'wait' to retry later (e.g. needs the player online).
-- Call error() to fail the order; the coins are refunded automatically.
---------------------------------------------------------------------------

local Deliver = {}

-- {"type":"vip","tier":"Gold","days":30}. Stacks days when the same tier is still active.
function Deliver.vip(order, payload, player)
    local tier = tostring(payload.tier or 'VIP')
    local days = tonumber(payload.days) or 30
    local now = os.time()

    local current
    if player then
        current = player.PlayerData.metadata.vip
    else
        local raw = MySQL.scalar.await("SELECT JSON_EXTRACT(metadata, '$.vip') FROM players WHERE citizenid = ?", { order.citizenid })
        current = raw and json.decode(raw) or nil
    end

    local base = now
    if type(current) == 'table' and current.tier == tier and (tonumber(current.expires) or 0) > now then
        base = tonumber(current.expires)
    end
    local vip = { tier = tier, expires = base + days * 86400 }

    if player then
        player.Functions.SetMetaData('vip', vip)
    else
        local changed = MySQL.update.await("UPDATE players SET metadata = JSON_SET(metadata, '$.vip', JSON_EXTRACT(?, '$')) WHERE citizenid = ?", {
            json.encode(vip), order.citizenid,
        })
        if changed == 0 then error('character not found') end
    end
    return true
end

-- {"type":"vehicle","model":"sultanrs","garage":"pillboxgarage"}
function Deliver.vehicle(order, payload)
    if type(payload.model) ~= 'string' or payload.model == '' then error('item has no vehicle model') end
    local garage = type(payload.garage) == 'string' and payload.garage or DEFAULT_GARAGE

    local ok, vehicleId = pcall(function()
        return exports.qbx_vehicles:CreatePlayerVehicle({ model = payload.model, citizenid = order.citizenid, garage = garage })
    end)
    if not ok or not vehicleId then error('could not create vehicle: ' .. tostring(vehicleId)) end

    -- Park it so it shows up in the garage straight away.
    MySQL.update.await('UPDATE player_vehicles SET state = 1, garage = ? WHERE id = ?', { garage, vehicleId })
    return true
end

-- {"type":"plate"} with input { vehicleId, oldPlate, plate } chosen on the website.
function Deliver.plate(order, _, _, input)
    if type(input) ~= 'table' or type(input.plate) ~= 'string' then error('no plate was chosen') end
    local plate = input.plate:upper()
    if not plate:match('^[A-Z0-9 ]+$') or #plate > 8 then error('invalid plate') end

    local vehicle = MySQL.single.await('SELECT id, state FROM player_vehicles WHERE id = ? AND citizenid = ?', { input.vehicleId, order.citizenid })
    if not vehicle then error('vehicle is no longer owned by this character') end
    if tonumber(vehicle.state) ~= 1 then error('vehicle was taken out of the garage') end

    local taken = MySQL.scalar.await('SELECT 1 FROM player_vehicles WHERE plate = ? AND id <> ?', { plate, vehicle.id })
    if taken then error('plate is already taken') end

    MySQL.update.await("UPDATE player_vehicles SET plate = ?, mods = JSON_SET(COALESCE(NULLIF(mods, ''), '{}'), '$.plate', ?) WHERE id = ?", {
        plate, plate, vehicle.id,
    })
    return true
end

-- {"type":"item","name":"phone","count":1}. Needs the character online with space in their pockets.
function Deliver.item(_, payload, player)
    if not player then return 'wait' end
    local src = player.PlayerData.source
    local count = math.max(math.floor(tonumber(payload.count) or 1), 1)

    if not exports.ox_inventory:CanCarryItem(src, payload.name, count) then
        notify(player, 'VIP Store: make space in your inventory to receive your order.', 'error')
        return 'wait'
    end
    local ok = exports.ox_inventory:AddItem(src, payload.name, count)
    if not ok then error('could not add item ' .. tostring(payload.name)) end
    return true
end

-- {"type":"money","account":"bank","amount":50000}
function Deliver.money(order, payload, player)
    local account = payload.account == 'cash' and 'cash' or 'bank'
    local amount = math.floor(tonumber(payload.amount) or 0)
    if amount <= 0 then error('invalid amount') end

    if player then
        player.Functions.AddMoney(account, amount, 'mmrp-vip-store')
    else
        local path = '$.' .. account
        local changed = MySQL.update.await(
            ('UPDATE players SET money = JSON_SET(money, \'%s\', COALESCE(JSON_EXTRACT(money, \'%s\'), 0) + ?) WHERE citizenid = ?'):format(path, path),
            { amount, order.citizenid }
        )
        if changed == 0 then error('character not found') end
    end
    return true
end

---------------------------------------------------------------------------
-- Order processing
---------------------------------------------------------------------------

local function refund(order, reason)
    local ok = MySQL.transaction.await({
        {
            query = [[UPDATE mmrp_vip_redemptions SET status = 'refunded', error = ? WHERE id = ?]],
            values = { reason:sub(1, 255), order.id },
        },
        {
            query = [[INSERT INTO mmrp_coin_wallets (fivem_id, balance) VALUES (?, ?)
                      ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)]],
            values = { order.fivem_id, order.price },
        },
        {
            query = [[INSERT INTO mmrp_coin_ledger (fivem_id, delta, balance_after, reason, reference, citizenid, redemption_id, note)
                      SELECT ?, ?, balance, 'refund', ?, ?, ?, ? FROM mmrp_coin_wallets WHERE fivem_id = ?]],
            values = { order.fivem_id, order.price, 'refund:' .. order.id, order.citizenid, order.id, reason:sub(1, 255), order.fivem_id },
        },
    })
    if not ok then
        -- Usually means refund:<id> already exists. Mark failed so staff can check it.
        MySQL.update.await([[UPDATE mmrp_vip_redemptions SET status = 'failed', error = ? WHERE id = ?]], { ('refund failed: ' .. reason):sub(1, 255), order.id })
    end
    return ok
end

---@return 'delivered'|'pending'|'refunded'|'failed'|'processing'|'missing'
local function process(id)
    -- Claim the order. Only one caller (webhook or poll) can win this update.
    local claimed = MySQL.update.await([[UPDATE mmrp_vip_redemptions SET status = 'processing', attempts = attempts + 1 WHERE id = ? AND status = 'pending']], { id })
    if claimed ~= 1 then
        return MySQL.scalar.await('SELECT status FROM mmrp_vip_redemptions WHERE id = ?', { id }) or 'missing'
    end

    local order = MySQL.single.await('SELECT * FROM mmrp_vip_redemptions WHERE id = ?', { id })
    local payload = json.decode(order.payload or '{}') or {}
    local input = order.input and json.decode(order.input) or nil
    local player = onlinePlayer(order.citizenid)
    local handler = Deliver[payload.type]

    local ok, result = pcall(function()
        if not handler then error('unknown item type: ' .. tostring(payload.type)) end
        return handler(order, payload, player, input)
    end)

    if ok and result == 'wait' then
        MySQL.update.await([[UPDATE mmrp_vip_redemptions SET status = 'pending' WHERE id = ?]], { id })
        return 'pending'
    end

    if ok then
        MySQL.update.await([[UPDATE mmrp_vip_redemptions SET status = 'delivered', delivered_at = NOW(), error = NULL WHERE id = ?]], { id })
        notify(player, ('VIP Store: %s has been delivered!'):format(order.item_name))
        log('delivered order #%d (%s) to %s', id, order.item_name, order.citizenid)
        return 'delivered'
    end

    local reason = tostring(result):gsub('^.-:%d+: ', '')
    warn('order #%d (%s) failed: %s. Refunding %d coins.', id, order.item_name, reason, order.price)
    if refund(order, reason) then
        notify(player, ('VIP Store: %s could not be delivered (%s). Your coins were refunded.'):format(order.item_name, reason), 'error')
        return 'refunded'
    end
    return 'failed'
end

local function processQueue(citizenid)
    local rows = citizenid
        and MySQL.query.await([[SELECT id FROM mmrp_vip_redemptions WHERE status = 'pending' AND citizenid = ? ORDER BY id LIMIT 25]], { citizenid })
        or MySQL.query.await([[SELECT id FROM mmrp_vip_redemptions WHERE status = 'pending' ORDER BY id LIMIT 25]])
    for _, row in ipairs(rows or {}) do
        process(row.id)
    end
end

---------------------------------------------------------------------------
-- Webhook (SetHttpHandler)
---------------------------------------------------------------------------

local function header(req, name)
    name = name:lower()
    for k, v in pairs(req.headers or {}) do
        if k:lower() == name then return v end
    end
end

SetHttpHandler(function(req, res)
    local function reply(code, body)
        res.writeHead(code, { ['Content-Type'] = 'application/json' })
        res.send(json.encode(body))
    end

    if req.path ~= '/deliver' then return reply(404, { error = 'not found' }) end
    if req.method ~= 'POST' then return reply(405, { error = 'method not allowed' }) end
    if #SECRET < 24 or not safeEquals(header(req, 'X-API-Secret'), SECRET) then
        return reply(401, { error = 'unauthorized' })
    end

    req.setDataHandler(function(body)
        local ok, data = pcall(json.decode, body or '')
        local id = ok and type(data) == 'table' and tonumber(data.redemptionId)
        if not id then return reply(400, { error = 'redemptionId required' }) end

        CreateThread(function()
            reply(200, { status = process(math.floor(id)) })
        end)
    end)
end)

---------------------------------------------------------------------------
-- Server Coins from Tebex
-- Tebex package command (console, "require player online" OFF), disable quantity on coin packs:
--     mmrp_addcoins {id} 500 {transaction}-coins500
-- The 3rd argument is a unique reference so the same purchase is never credited twice.
-- Without it the grant is logged as an admin adjustment.
---------------------------------------------------------------------------

RegisterCommand('mmrp_addcoins', function(source, args)
    if source ~= 0 then return end -- server console / Tebex only

    local fivemId = tostring(args[1] or ''):gsub('^fivem:', '')
    local amount = math.floor(tonumber(args[2]) or 0)
    local reference = args[3] and ('tebex:' .. args[3]) or nil

    if not fivemId:match('^%d+$') or amount <= 0 then
        return warn('usage: mmrp_addcoins <cfx id> <amount> [unique reference]')
    end

    CreateThread(function()
        local ok = MySQL.transaction.await({
            {
                query = [[INSERT INTO mmrp_coin_wallets (fivem_id, balance) VALUES (?, ?)
                          ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)]],
                values = { fivemId, amount },
            },
            {
                query = [[INSERT INTO mmrp_coin_ledger (fivem_id, delta, balance_after, reason, reference, note)
                          SELECT ?, ?, balance, ?, ?, ? FROM mmrp_coin_wallets WHERE fivem_id = ?]],
                values = { fivemId, amount, reference and 'tebex' or 'admin', reference, 'mmrp_addcoins', fivemId },
            },
        })

        if not ok then
            return warn('coins NOT added for fivem:%s (reference %s already used?)', fivemId, tostring(reference))
        end
        log('added %d coins to fivem:%s (%s)', amount, fivemId, reference or 'admin')

        local src = sourceForFivemId(fivemId)
        if src then
            exports.qbx_core:Notify(src, ('You received %d Server Coins. Spend them in the VIP Store on mmrp.co.uk'):format(amount), 'success', 7500)
        end
    end)
end, true)

---------------------------------------------------------------------------
-- Startup + queue
---------------------------------------------------------------------------

-- Retry queued orders as soon as the character loads in.
AddEventHandler('QBCore:Server:PlayerLoaded', function(player)
    local citizenid = player and player.PlayerData and player.PlayerData.citizenid
    if citizenid then
        SetTimeout(5000, function() processQueue(citizenid) end)
    end
end)

CreateThread(function()
    -- Orders stuck in 'processing' were interrupted by a restart: put them back in the queue.
    MySQL.update.await([[UPDATE mmrp_vip_redemptions SET status = 'pending' WHERE status = 'processing']])

    for _, src in ipairs(GetPlayers()) do
        linkPlayer(tonumber(src))
    end

    log('ready. Webhook: /%s/deliver, polling every %ds', GetCurrentResourceName(), POLL_SECONDS)
    while true do
        processQueue()
        Wait(POLL_SECONDS * 1000)
    end
end)
