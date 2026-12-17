fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'mmrp_app_bridge'
author 'Midland Madness Roleplay'
description 'Website bridge: VIP store delivery, Server Coins and Cfx.re account linking'
version '1.0.0'

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server.lua',
}

dependencies {
    'oxmysql',
    'qbx_core',
}
