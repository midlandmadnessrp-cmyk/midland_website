-- Midland Madness player portal: Server Coins + VIP store.
-- Run once against the Qbox database (the same one oxmysql uses). Safe to re-run.
-- Requires MariaDB 10.4+ or MySQL 8+.

-- Cfx.re account -> Rockstar licences. Filled by mmrp_app_bridge whenever a player joins,
-- so the website can find characters even on Qbox builds without the `users` table.
CREATE TABLE IF NOT EXISTS `mmrp_app_links` (
  `fivem_id`   VARCHAR(20)  NOT NULL,
  `license`    VARCHAR(60)  DEFAULT NULL,
  `license2`   VARCHAR(60)  DEFAULT NULL,
  `discord`    VARCHAR(40)  DEFAULT NULL,
  `name`       VARCHAR(100) DEFAULT NULL,
  `updated_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`fivem_id`),
  KEY `idx_license` (`license`),
  KEY `idx_license2` (`license2`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One coin balance per Cfx.re account (shared across characters).
CREATE TABLE IF NOT EXISTS `mmrp_coin_wallets` (
  `fivem_id`   VARCHAR(20)  NOT NULL,
  `balance`    INT UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`fivem_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Append-only history of every coin movement. `reference` is unique so a Tebex transaction
-- or a website order can only ever be applied once.
CREATE TABLE IF NOT EXISTS `mmrp_coin_ledger` (
  `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `fivem_id`      VARCHAR(20)     NOT NULL,
  `delta`         INT             NOT NULL,
  `balance_after` INT UNSIGNED    NOT NULL,
  `reason`        ENUM('tebex','redeem','refund','admin') NOT NULL,
  `reference`     VARCHAR(120)    DEFAULT NULL,
  `citizenid`     VARCHAR(50)     DEFAULT NULL,
  `redemption_id` BIGINT UNSIGNED DEFAULT NULL,
  `note`          VARCHAR(255)    DEFAULT NULL,
  `created_at`    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_reference` (`reference`),
  KEY `idx_fivem` (`fivem_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What players can spend coins on. `payload` tells the bridge what to deliver:
--   {"type":"vip","tier":"Gold","days":30}
--   {"type":"vehicle","model":"sultanrs","garage":"pillboxgarage"}
--   {"type":"plate"}                                   (player picks vehicle + text on the site)
--   {"type":"item","name":"phone","count":1}           (waits until the character is online)
--   {"type":"money","account":"bank","amount":50000}
CREATE TABLE IF NOT EXISTS `mmrp_vip_items` (
  `id`               VARCHAR(64)  NOT NULL,
  `name`             VARCHAR(100) NOT NULL,
  `description`      TEXT         DEFAULT NULL,
  `category`         ENUM('perk','plate','vehicle') NOT NULL DEFAULT 'perk',
  `price`            INT UNSIGNED NOT NULL,
  `image`            VARCHAR(255) DEFAULT NULL,
  `payload`          LONGTEXT     NOT NULL CHECK (JSON_VALID(`payload`)),
  `stock`            INT UNSIGNED DEFAULT NULL COMMENT 'NULL = unlimited',
  `per_player_limit` INT UNSIGNED DEFAULT NULL COMMENT 'NULL = unlimited',
  `active`           TINYINT(1)   NOT NULL DEFAULT 1,
  `sort_order`       INT          NOT NULL DEFAULT 0,
  `created_at`       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Orders placed on the website. payload is a snapshot of the item at purchase time.
CREATE TABLE IF NOT EXISTS `mmrp_vip_redemptions` (
  `id`           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `fivem_id`     VARCHAR(20)     NOT NULL,
  `citizenid`    VARCHAR(50)     NOT NULL,
  `item_id`      VARCHAR(64)     NOT NULL,
  `item_name`    VARCHAR(100)    NOT NULL,
  `price`        INT UNSIGNED    NOT NULL,
  `payload`      LONGTEXT        NOT NULL CHECK (JSON_VALID(`payload`)),
  `input`        LONGTEXT        DEFAULT NULL CHECK (`input` IS NULL OR JSON_VALID(`input`)),
  `status`       ENUM('pending','processing','delivered','failed','refunded') NOT NULL DEFAULT 'pending',
  `attempts`     INT UNSIGNED    NOT NULL DEFAULT 0,
  `error`        VARCHAR(255)    DEFAULT NULL,
  `created_at`   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `delivered_at` TIMESTAMP       NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_status` (`status`, `id`),
  KEY `idx_fivem` (`fivem_id`, `id`),
  KEY `idx_item` (`item_id`, `fivem_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Example catalogue. Edit prices/models to suit the city, or delete and add your own.
INSERT IGNORE INTO `mmrp_vip_items` (`id`, `name`, `description`, `category`, `price`, `payload`, `per_player_limit`, `sort_order`) VALUES
  ('vip-silver-30', 'VIP Silver (30 days)', 'Silver tag, priority queue and a monthly bank bonus for 30 days.', 'perk', 500,  '{"type":"vip","tier":"Silver","days":30}', NULL, 10),
  ('vip-gold-30',   'VIP Gold (30 days)',   'Everything in Silver plus Gold-only perks for 30 days.',          'perk', 1000, '{"type":"vip","tier":"Gold","days":30}',   NULL, 20),
  ('custom-plate',  'Custom Plate',         'Put your own text on any vehicle you own. Up to 8 characters.',  'plate', 750, '{"type":"plate"}',                         NULL, 30),
  ('veh-sultanrs',  'Sultan RS',            'Delivered straight to your garage.',                              'vehicle', 2500, '{"type":"vehicle","model":"sultanrs"}', 1, 40);

-- Website DB user (adjust host/password). Read-only on Qbox tables, read/write on mmrp_*.
-- CREATE USER 'mmrp_web'@'%' IDENTIFIED BY 'change-me';
-- GRANT SELECT ON `qbox`.`players` TO 'mmrp_web'@'%';
-- GRANT SELECT ON `qbox`.`users` TO 'mmrp_web'@'%';
-- GRANT SELECT ON `qbox`.`player_vehicles` TO 'mmrp_web'@'%';
-- GRANT SELECT ON `qbox`.`mmrp_app_links` TO 'mmrp_web'@'%';
-- GRANT SELECT, INSERT, UPDATE ON `qbox`.`mmrp_coin_wallets` TO 'mmrp_web'@'%';
-- GRANT SELECT, INSERT ON `qbox`.`mmrp_coin_ledger` TO 'mmrp_web'@'%';
-- GRANT SELECT, UPDATE ON `qbox`.`mmrp_vip_items` TO 'mmrp_web'@'%';
-- GRANT SELECT, INSERT ON `qbox`.`mmrp_vip_redemptions` TO 'mmrp_web'@'%';
