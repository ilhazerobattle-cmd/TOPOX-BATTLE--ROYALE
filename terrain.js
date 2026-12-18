// terrain.js — GERADO a partir de src/shared/worldData.ts (transpilado com tsc).
// É o terreno EXATO do jogo (colinas, estradas, base das casas, costa).
// Não editar à mão: se o mapa mudar, gere de novo a partir de worldData.ts.
// O server.js importa daqui groundHeightAt() e HOUSES para posicionar
// bots, veículos e loot no chão e para o teste de linha de visão dos bots.

export const ISLAND_RADIUS = 250;
export const WATER_LEVEL = -1.6;
export const HOUSES = [
    {
        id: 'house_villa_center',
        name: 'Vila Central',
        style: 'villa',
        x: -16,
        z: 10,
        width: 14,
        depth: 11,
        wallHeight: 3.8,
        wallColor: 0xe6dcc8,
        roofColor: 0x8c3b2b,
        floorColor: 0x6b4c35,
        doors: [
            { side: 'S', offset: 0, width: 2.4, height: 2.6 },
            { side: 'E', offset: -1.5, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: -3.2, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3.2, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 },
        ],
        interiorDivider: 'x',
    },
    {
        id: 'house_cafe_center',
        name: 'Armazém Urbano',
        style: 'warehouse',
        x: 18,
        z: -12,
        width: 13,
        depth: 10,
        wallHeight: 4.1,
        wallColor: 0x9aa5b1,
        roofColor: 0x334155,
        floorColor: 0x525866,
        doors: [
            { side: 'W', offset: 0, width: 2.8, height: 2.8 },
            { side: 'S', offset: 2.5, width: 2.4, height: 2.7 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 3.0, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
        ],
    },
    {
        id: 'house_barracks_north',
        name: 'Base Militar Norte',
        style: 'barracks',
        x: -4,
        z: -108,
        width: 16,
        depth: 11,
        wallHeight: 3.9,
        wallColor: 0x6b7265,
        roofColor: 0x2f362d,
        floorColor: 0x4b524a,
        doors: [
            { side: 'S', offset: -3.5, width: 2.5, height: 2.7 },
            { side: 'S', offset: 3.5, width: 2.5, height: 2.7 },
            { side: 'N', offset: 0, width: 2.5, height: 2.7 },
        ],
        windows: [
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
            { side: 'W', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
        ],
        interiorDivider: 'z',
    },
    {
        id: 'house_harbor_south',
        name: 'Porto Sul',
        style: 'warehouse',
        x: 16,
        z: 116,
        width: 15,
        depth: 12,
        wallHeight: 4.2,
        wallColor: 0x7c8a99,
        roofColor: 0x1e3a5f,
        floorColor: 0x475569,
        doors: [
            { side: 'N', offset: 0, width: 3.0, height: 2.8 },
            { side: 'W', offset: 2.0, width: 2.5, height: 2.7 },
        ],
        windows: [
            { side: 'S', offset: -3.0, width: 2.4, sillHeight: 1.1, height: 1.3 },
            { side: 'S', offset: 3.0, width: 2.4, sillHeight: 1.1, height: 1.3 },
            { side: 'E', offset: 0, width: 2.4, sillHeight: 1.1, height: 1.3 },
        ],
    },
    {
        id: 'house_farm_west',
        name: 'Fazenda Oeste',
        style: 'cabin',
        x: -112,
        z: -14,
        width: 12,
        depth: 10,
        wallHeight: 3.6,
        wallColor: 0x8b6343,
        roofColor: 0x5c2e1f,
        floorColor: 0x5c4028,
        doors: [
            { side: 'E', offset: 0, width: 2.4, height: 2.6 },
            { side: 'S', offset: -2.0, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'house_east_outpost',
        name: 'Posto Leste',
        style: 'villa',
        x: 112,
        z: 18,
        width: 12,
        depth: 10,
        wallHeight: 3.7,
        wallColor: 0xd9cdb8,
        roofColor: 0x7a3324,
        floorColor: 0x6b4c35,
        doors: [
            { side: 'W', offset: 0, width: 2.4, height: 2.6 },
            { side: 'N', offset: 2.0, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'E', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'S', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'house_hill_cabin',
        name: 'Mirante Colina',
        style: 'cabin',
        x: 78,
        z: -86,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0x7c583a,
        roofColor: 0x3b2f2f,
        floorColor: 0x593d25,
        doors: [
            { side: 'S', offset: 0, width: 2.3, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 },
            { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'house_tower_north',
        name: 'Torre de Vigia Norte',
        style: 'tower',
        x: -58,
        z: -58,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'house_shop_center',
        name: 'Loja Central',
        style: 'shop',
        x: 28,
        z: 34,
        width: 13,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xe8dcc3,
        roofColor: 0x2f4858,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 },
            { side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_station_east',
        name: 'Posto Leste',
        style: 'station',
        x: 58,
        z: 52,
        width: 16,
        depth: 12,
        wallHeight: 4.6,
        wallColor: 0xb9c0c7,
        roofColor: 0xc2410c,
        floorColor: 0x525866,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.0 },
            { side: 'S', offset: 3, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_tower_south',
        name: 'Torre de Vigia Sul',
        style: 'tower',
        x: -72,
        z: 66,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'house_warehouse_ne',
        name: 'Galpão Nordeste',
        style: 'warehouse',
        x: 52,
        z: -58,
        width: 17,
        depth: 12,
        wallHeight: 4.8,
        wallColor: 0x9aa5b1,
        roofColor: 0x334155,
        floorColor: 0x525866,
        doors: [{ side: 'W', offset: 0, width: 3.2, height: 3.0 },
            { side: 'S', offset: -4, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_villa_nw',
        name: 'Vila Noroeste',
        style: 'villa',
        x: -88,
        z: -62,
        width: 13,
        depth: 10,
        wallHeight: 3.8,
        wallColor: 0xe6dcc8,
        roofColor: 0x8c3b2b,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 },
            { side: 'E', offset: 0, width: 2.2, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_cabin_se',
        name: 'Cabana Sudeste',
        style: 'cabin',
        x: 88,
        z: 78,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0x8b6343,
        roofColor: 0x5c2e1f,
        floorColor: 0x5c4028,
        doors: [{ side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 },
            { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
            { side: 'S', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'house_shop_west',
        name: 'Mercado Oeste',
        style: 'shop',
        x: -52,
        z: 52,
        width: 14,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xdcc9a8,
        roofColor: 0x1e3a5f,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 },
            { side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_barracks_se',
        name: 'Quartel Sudeste',
        style: 'barracks',
        x: 62,
        z: 88,
        width: 15,
        depth: 11,
        wallHeight: 3.9,
        wallColor: 0x6b7265,
        roofColor: 0x2f362d,
        floorColor: 0x4b524a,
        doors: [{ side: 'N', offset: 0, width: 2.5, height: 2.7 },
            { side: 'W', offset: 0, width: 2.5, height: 2.7 }],
        windows: [{ side: 'S', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 }],
        interiorDivider: 'z',
    },
    {
        id: 'house_cabin_ne',
        name: 'Cabana Nordeste',
        style: 'cabin',
        x: 118,
        z: -52,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0x7c583a,
        roofColor: 0x3b2f2f,
        floorColor: 0x593d25,
        doors: [{ side: 'S', offset: 0, width: 2.3, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 },
            { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'house_villa_beach',
        name: 'Casa da Praia',
        style: 'villa',
        x: -118,
        z: 58,
        width: 12,
        depth: 10,
        wallHeight: 3.7,
        wallColor: 0xd9cdb8,
        roofColor: 0x7a3324,
        floorColor: 0x6b4c35,
        doors: [{ side: 'E', offset: 0, width: 2.4, height: 2.6 },
            { side: 'N', offset: 2, width: 2.2, height: 2.6 }],
        windows: [{ side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'S', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'house_warehouse_north',
        name: 'Depósito Norte',
        style: 'warehouse',
        x: 38,
        z: -118,
        width: 16,
        depth: 12,
        wallHeight: 4.4,
        wallColor: 0x7c8a99,
        roofColor: 0x1e3a5f,
        floorColor: 0x475569,
        doors: [{ side: 'S', offset: 0, width: 3.0, height: 2.8 },
            { side: 'W', offset: 2, width: 2.5, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.0, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_ruin_wall',
        name: 'Muro em Ruínas',
        style: 'barracks',
        x: -38,
        z: 88,
        width: 10,
        depth: 3,
        wallHeight: 2.0,
        wallColor: 0x8d8578,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [],
        windows: [],
    },
    {
        id: 'house_tower_west',
        name: 'Torre de Vigia Oeste',
        style: 'tower',
        x: -128,
        z: -78,
        width: 7,
        depth: 7,
        wallHeight: 6.8,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 },
            { side: 'S', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }],
    },
    // Novas construções — 2ª leva (2026-12-09): +10 casas na Ilha Aurora
    {
        id: 'house_villa_north',
        name: 'Vila do Norte',
        style: 'villa',
        x: -90,
        z: -122,
        width: 13,
        depth: 10,
        wallHeight: 3.8,
        wallColor: 0xe6dcc8,
        roofColor: 0x8c3b2b,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }, { side: 'E', offset: -1.5, width: 2.2, height: 2.6 }],
        windows: [{ side: 'N', offset: -3.2, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'N', offset: 3.2, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_tower_north2',
        name: 'Torre de Vigia do Farol',
        style: 'tower',
        x: -40,
        z: -140,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'house_shop_ne',
        name: 'Loja Nordeste',
        style: 'shop',
        x: 120,
        z: -92,
        width: 14,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xdcc9a8,
        roofColor: 0x1e3a5f,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 }, { side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 }, { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_cabin_east',
        name: 'Cabana Leste',
        style: 'cabin',
        x: 150,
        z: -14,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0x8b6343,
        roofColor: 0x5c2e1f,
        floorColor: 0x5c4028,
        doors: [{ side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 }, { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 }, { side: 'S', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'house_warehouse_west',
        name: 'Galpão Oeste',
        style: 'warehouse',
        x: -140,
        z: 20,
        width: 16,
        depth: 12,
        wallHeight: 4.8,
        wallColor: 0x9aa5b1,
        roofColor: 0x334155,
        floorColor: 0x525866,
        doors: [{ side: 'W', offset: 0, width: 3.2, height: 3.0 }, { side: 'S', offset: -4, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 }, { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_station_south',
        name: 'Posto Sul',
        style: 'station',
        x: -40,
        z: 140,
        width: 15,
        depth: 11,
        wallHeight: 4.6,
        wallColor: 0xb9c0c7,
        roofColor: 0xc2410c,
        floorColor: 0x525866,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.0 }, { side: 'S', offset: 3, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 }, { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_villa_se',
        name: 'Vila Sudeste',
        style: 'villa',
        x: 66,
        z: 136,
        width: 12,
        depth: 10,
        wallHeight: 3.7,
        wallColor: 0xd9cdb8,
        roofColor: 0x7a3324,
        floorColor: 0x6b4c35,
        doors: [{ side: 'E', offset: 0, width: 2.4, height: 2.6 }, { side: 'N', offset: 2, width: 2.2, height: 2.6 }],
        windows: [{ side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 }, { side: 'S', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_tower_nw2',
        name: 'Torre de Vigia Noroeste',
        style: 'tower',
        x: -130,
        z: -40,
        width: 7,
        depth: 7,
        wallHeight: 6.8,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }, { side: 'S', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'house_barracks_center',
        name: 'Quartel Central',
        style: 'barracks',
        x: 66,
        z: -12,
        width: 13,
        depth: 10,
        wallHeight: 3.9,
        wallColor: 0x6b7265,
        roofColor: 0x2f362d,
        floorColor: 0x4b524a,
        doors: [{ side: 'N', offset: 0, width: 2.5, height: 2.7 }, { side: 'W', offset: 0, width: 2.5, height: 2.7 }],
        windows: [{ side: 'S', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 }, { side: 'E', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 }],
        interiorDivider: 'z',
    },
    {
        id: 'house_tower_se',
        name: 'Torre de Vigia Sudeste',
        style: 'tower',
        x: 100,
        z: 114,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    // --- Casas novas (2026-12-09, estilos novos no estilo Kenney City Kit /
    // KayKit City Builder Bits — procedural, não GLB; ver structures.ts).
    // Coordenadas escolhidas longe das casas existentes (sem sobreposição).
    // AJUSTE DE COLISÃO (merge 2026-12-09): a Torre de Rádio estava em (36,-88),
    // em cima da estrada (0,-86)-(78,-86) — movida para (36,-96), 8 m ao norte.
    {
        id: 'house_farmacia_nw',
        name: 'Farmácia',
        style: 'farmacia',
        x: -46,
        z: -96,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0xe8f5e9,
        roofColor: 0x166534,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
            { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'house_bombeiros_east',
        name: 'Quartel de Bombeiros',
        style: 'bombeiros',
        x: 96,
        z: -14,
        width: 16,
        depth: 12,
        wallHeight: 4.6,
        wallColor: 0xb91c1c,
        roofColor: 0x7f1d1d,
        floorColor: 0x475569,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.2 },
            { side: 'S', offset: 3, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_igreja_center',
        name: 'Igreja',
        style: 'igreja',
        x: -30,
        z: 46,
        width: 10,
        depth: 12,
        wallHeight: 5.2,
        wallColor: 0xf5f0e6,
        roofColor: 0x78350f,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 2.6, height: 3.0 }],
        windows: [{ side: 'W', offset: 0, width: 1.6, sillHeight: 1.6, height: 2.0 },
            { side: 'E', offset: 0, width: 1.6, sillHeight: 1.6, height: 2.0 },
            { side: 'N', offset: 0, width: 1.6, sillHeight: 1.6, height: 2.0 }],
    },
    {
        id: 'house_radio_north',
        name: 'Torre de Rádio',
        style: 'radio',
        x: 36,
        z: -96,
        width: 8,
        depth: 8,
        wallHeight: 3.4,
        wallColor: 0x9ca3af,
        roofColor: 0x374151,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 1.8, sillHeight: 1.0, height: 1.2 },
            { side: 'E', offset: 0, width: 1.8, sillHeight: 1.0, height: 1.2 }],
    },
    {
        id: 'house_tower_ring_e',
        name: 'Torre do Anel Leste',
        style: 'tower',
        x: 185,
        z: 45,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'house_tower_ring_w',
        name: 'Torre do Anel Oeste',
        style: 'tower',
        x: -185,
        z: -45,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0x8a8f96,
        roofColor: 0x3f4750,
        floorColor: 0x4b524a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'house_villa_ring_s',
        name: 'Vila do Anel Sul',
        style: 'villa',
        x: 45,
        z: 195,
        width: 14,
        depth: 11,
        wallHeight: 3.8,
        wallColor: 0xe6dcc8,
        roofColor: 0x8c3b2b,
        floorColor: 0x6b4c35,
        doors: [
            { side: 'S', offset: 0, width: 2.4, height: 2.6 },
            { side: 'E', offset: -1.5, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: -3.2, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3.2, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 },
        ],
        interiorDivider: 'x',
    },
    {
        id: 'house_cabin_ring_n',
        name: 'Cabana do Anel Norte',
        style: 'cabin',
        x: -45,
        z: -195,
        width: 12,
        depth: 10,
        wallHeight: 3.6,
        wallColor: 0x8b6343,
        roofColor: 0x5c2e1f,
        floorColor: 0x5c4028,
        doors: [
            { side: 'E', offset: 0, width: 2.4, height: 2.6 },
            { side: 'S', offset: -2.0, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'house_shop_ring_se',
        name: 'Mercado do Anel Sudeste',
        style: 'shop',
        x: 150,
        z: 135,
        width: 13,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xe8dcc3,
        roofColor: 0x2f4858,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 },
            { side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'house_warehouse_ring_sw',
        name: 'Galpão do Anel Sudoeste',
        style: 'warehouse',
        x: -150,
        z: 135,
        width: 13,
        depth: 10,
        wallHeight: 4.1,
        wallColor: 0x9aa5b1,
        roofColor: 0x334155,
        floorColor: 0x525866,
        doors: [
            { side: 'W', offset: 0, width: 2.8, height: 2.8 },
            { side: 'S', offset: 2.5, width: 2.4, height: 2.7 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 3.0, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
        ],
    },
    {
        id: 'house_station_ring_ne',
        name: 'Posto do Anel Nordeste',
        style: 'station',
        x: 135,
        z: -165,
        width: 16,
        depth: 12,
        wallHeight: 4.6,
        wallColor: 0xb9c0c7,
        roofColor: 0xc2410c,
        floorColor: 0x525866,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.0 },
            { side: 'S', offset: 3, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'house_barracks_ring_nw',
        name: 'Quartel do Anel Noroeste',
        style: 'barracks',
        x: -165,
        z: -135,
        width: 16,
        depth: 11,
        wallHeight: 3.9,
        wallColor: 0x6b7265,
        roofColor: 0x2f362d,
        floorColor: 0x4b524a,
        doors: [
            { side: 'S', offset: -3.5, width: 2.5, height: 2.7 },
            { side: 'S', offset: 3.5, width: 2.5, height: 2.7 },
            { side: 'N', offset: 0, width: 2.5, height: 2.7 },
        ],
        windows: [
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
            { side: 'W', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
        ],
        interiorDivider: 'z',
    },
    {
        // BASE AÉREA (2026-12-10, "Military Airfield" by vinish.dev, CC BY 4.0,
        // enviado pelo Gilberto): marco no norte da Ilha, na beira do mapa.
        // Pátio aberto de 90×90 m (GLB de 200×200 m em escala 0,45) com pista,
        // 2 hangares, torre de controle, jatos e avião de carga.
        id: 'house_airfield_north',
        name: 'Base Aérea',
        style: 'airfield',
        x: 50,
        z: -180,
        width: 90,
        depth: 90,
        wallHeight: 10,
        wallColor: 0x6b7280,
        roofColor: 0x374151,
        floorColor: 0x4b5563,
        doors: [],
        windows: [],
    },
];
export const ROADS = [
    { x1: 0, z1: -145, x2: 0, z2: 145, width: 8.5 },
    { x1: -145, z1: 0, x2: 145, z2: 0, width: 8.5 },
    { x1: 0, z1: -86, x2: 78, z2: -86, width: 6.5 },
    { x1: 0, z1: 116, x2: 16, z2: 116, width: 6.5 },
];
export const INITIAL_VEHICLES = [
    { id: 'veh_suv_center', type: 'suv', x: 6, z: 12, yaw: -Math.PI * 0.25 },
    { id: 'veh_sedan_north', type: 'sedan', x: -8, z: -84, yaw: Math.PI },
    { id: 'veh_buggy_east', type: 'buggy', x: 88, z: 6, yaw: -Math.PI * 0.5 },
    { id: 'veh_jeep_west', type: 'jeep', x: -86, z: -6, yaw: Math.PI * 0.5 },
    { id: 'veh_buggy_south', type: 'buggy', x: -6, z: 96, yaw: 0 },
    // Novos (2026-12-09, Kenney Car Kit 3.1, CC0): esportivo e caminhonete.
    { id: 'veh_sport_center', type: 'sport', x: 40, z: 26, yaw: -Math.PI * 0.5 },
    { id: 'veh_pickup_north', type: 'pickup', x: -30, z: -40, yaw: Math.PI * 0.5 },
];
export const LOOT_SPAWNS = [
    // Vila Central (-16, 10)
    { id: 'loot_1', x: -19, z: 9, insideHouseId: 'house_villa_center', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_2', x: -13, z: 12, insideHouseId: 'house_villa_center', kind: 'medkit' },
    { id: 'loot_3', x: -15, z: 7, insideHouseId: 'house_villa_center', kind: 'armor' },
    { id: 'loot_gelo_1', x: -18, z: 12, insideHouseId: 'house_villa_center', kind: 'gelo' },
    { id: 'loot_frag_1', x: -12, z: 9, insideHouseId: 'house_villa_center', kind: 'frag' },
    // Café Central (18, -12)
    { id: 'loot_4', x: 16, z: -13, insideHouseId: 'house_cafe_center', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_5', x: 21, z: -10, insideHouseId: 'house_cafe_center', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_6', x: 18, z: -14, insideHouseId: 'house_cafe_center', kind: 'ammo' },
    { id: 'loot_smoke_1', x: 15, z: -10, insideHouseId: 'house_cafe_center', kind: 'smoke' },
    { id: 'loot_uav_1', x: 20, z: -14, insideHouseId: 'house_cafe_center', kind: 'uav' },
    // Quartel Norte (-4, -108)
    { id: 'loot_7', x: -8, z: -108, insideHouseId: 'house_barracks_north', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_8', x: 0, z: -108, insideHouseId: 'house_barracks_north', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_9', x: -4, z: -105, insideHouseId: 'house_barracks_north', kind: 'armor' },
    { id: 'loot_10', x: -4, z: -111, insideHouseId: 'house_barracks_north', kind: 'medkit' },
    { id: 'loot_gelo_2', x: -1, z: -111, insideHouseId: 'house_barracks_north', kind: 'gelo' },
    { id: 'loot_frag_2', x: -8, z: -105, insideHouseId: 'house_barracks_north', kind: 'frag' },
    { id: 'loot_uav_2', x: 1, z: -105, insideHouseId: 'house_barracks_north', kind: 'uav' },
    // Porto Sul (16, 116)
    { id: 'loot_11', x: 13, z: 116, insideHouseId: 'house_harbor_south', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_12', x: 19, z: 118, insideHouseId: 'house_harbor_south', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_13', x: 16, z: 113, insideHouseId: 'house_harbor_south', kind: 'medkit' },
    { id: 'loot_14', x: 18, z: 113, insideHouseId: 'house_harbor_south', kind: 'armor' },
    { id: 'loot_smoke_2', x: 13, z: 119, insideHouseId: 'house_harbor_south', kind: 'smoke' },
    // Fazenda Oeste (-112, -14)
    { id: 'loot_15', x: -114, z: -14, insideHouseId: 'house_farm_west', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_16', x: -109, z: -12, insideHouseId: 'house_farm_west', kind: 'armor' },
    { id: 'loot_17', x: -111, z: -16, insideHouseId: 'house_farm_west', kind: 'medkit' },
    { id: 'loot_gelo_3', x: -114, z: -11, insideHouseId: 'house_farm_west', kind: 'gelo' },
    { id: 'loot_frag_3', x: -109, z: -16, insideHouseId: 'house_farm_west', kind: 'frag' },
    // Posto Leste (112, 18)
    { id: 'loot_18', x: 110, z: 18, insideHouseId: 'house_east_outpost', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_19', x: 114, z: 20, insideHouseId: 'house_east_outpost', kind: 'medkit' },
    { id: 'loot_20', x: 112, z: 16, insideHouseId: 'house_east_outpost', kind: 'ammo' },
    { id: 'loot_smoke_3', x: 115, z: 16, insideHouseId: 'house_east_outpost', kind: 'smoke' },
    { id: 'loot_uav_3', x: 109, z: 20, insideHouseId: 'house_east_outpost', kind: 'uav' },
    // Mirante Colina (78, -86)
    { id: 'loot_21', x: 78, z: -86, insideHouseId: 'house_hill_cabin', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_22', x: 75, z: -84, insideHouseId: 'house_hill_cabin', kind: 'medkit' },
    { id: 'loot_gelo_4', x: 80, z: -88, insideHouseId: 'house_hill_cabin', kind: 'gelo' },
    { id: 'loot_frag_4', x: 76, z: -88, insideHouseId: 'house_hill_cabin', kind: 'frag' },
    // Caches externos táticos
    { id: 'loot_23', x: 8, z: -48, kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_24', x: -52, z: 6, kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_25', x: 54, z: -6, kind: 'medkit' },
    { id: 'loot_26', x: -8, z: 58, kind: 'armor' },
    { id: 'loot_27', x: -64, z: -62, kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_28', x: 64, z: 62, kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_gelo_5', x: 5, z: 6, kind: 'gelo' },
    { id: 'loot_frag_5', x: -6, z: -8, kind: 'frag' },
    { id: 'loot_smoke_4', x: 42, z: 42, kind: 'smoke' },
    { id: 'loot_uav_4', x: -46, z: 46, kind: 'uav' },
    // Novas construções (2026-12-09): loot dentro das casas novas
    { id: 'loot_29', x: -60, z: -58, insideHouseId: 'house_tower_north', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_30', x: -56, z: -56, insideHouseId: 'house_tower_north', kind: 'medkit' },
    { id: 'loot_31', x: 26, z: 34, insideHouseId: 'house_shop_center', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_32', x: 30, z: 36, insideHouseId: 'house_shop_center', kind: 'armor' },
    { id: 'loot_gelo_6', x: 29, z: 32, insideHouseId: 'house_shop_center', kind: 'gelo' },
    { id: 'loot_33', x: 56, z: 52, insideHouseId: 'house_station_east', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_34', x: 60, z: 54, insideHouseId: 'house_station_east', kind: 'ammo' },
    { id: 'loot_35', x: -74, z: 66, insideHouseId: 'house_tower_south', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_36', x: -70, z: 68, insideHouseId: 'house_tower_south', kind: 'medkit' },
    { id: 'loot_37', x: 50, z: -58, insideHouseId: 'house_warehouse_ne', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_38', x: 54, z: -56, insideHouseId: 'house_warehouse_ne', kind: 'armor' },
    { id: 'loot_39', x: -90, z: -62, insideHouseId: 'house_villa_nw', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_40', x: -86, z: -60, insideHouseId: 'house_villa_nw', kind: 'medkit' },
    { id: 'loot_41', x: 86, z: 78, insideHouseId: 'house_cabin_se', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_gelo_7', x: 90, z: 80, insideHouseId: 'house_cabin_se', kind: 'gelo' },
    { id: 'loot_42', x: -54, z: 52, insideHouseId: 'house_shop_west', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_43', x: -50, z: 54, insideHouseId: 'house_shop_west', kind: 'armor' },
    { id: 'loot_44', x: 60, z: 88, insideHouseId: 'house_barracks_se', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_45', x: 64, z: 90, insideHouseId: 'house_barracks_se', kind: 'medkit' },
    { id: 'loot_46', x: 116, z: -52, insideHouseId: 'house_cabin_ne', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_47', x: 120, z: -50, insideHouseId: 'house_cabin_ne', kind: 'medkit' },
    { id: 'loot_48', x: -120, z: 58, insideHouseId: 'house_villa_beach', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_49', x: -116, z: 60, insideHouseId: 'house_villa_beach', kind: 'armor' },
    { id: 'loot_50', x: 36, z: -118, insideHouseId: 'house_warehouse_north', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_51', x: 40, z: -116, insideHouseId: 'house_warehouse_north', kind: 'ammo' },
    { id: 'loot_52', x: -130, z: -78, insideHouseId: 'house_tower_west', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_53', x: -126, z: -76, insideHouseId: 'house_tower_west', kind: 'medkit' },
    // Novas construções — 2ª leva (2026-12-09): loot dentro das casas novas
    { id: 'loot_54', x: -92, z: -122, insideHouseId: 'house_villa_north', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_55', x: -88, z: -120, insideHouseId: 'house_villa_north', kind: 'medkit' },
    { id: 'loot_gelo_8', x: -90, z: -124, insideHouseId: 'house_villa_north', kind: 'gelo' },
    { id: 'loot_56', x: -42, z: -140, insideHouseId: 'house_tower_north2', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_57', x: -38, z: -138, insideHouseId: 'house_tower_north2', kind: 'armor' },
    { id: 'loot_58', x: 118, z: -92, insideHouseId: 'house_shop_ne', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_59', x: 122, z: -90, insideHouseId: 'house_shop_ne', kind: 'ammo' },
    { id: 'loot_60', x: 148, z: -14, insideHouseId: 'house_cabin_east', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_61', x: 152, z: -12, insideHouseId: 'house_cabin_east', kind: 'medkit' },
    { id: 'loot_62', x: -142, z: 20, insideHouseId: 'house_warehouse_west', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_63', x: -138, z: 22, insideHouseId: 'house_warehouse_west', kind: 'armor' },
    { id: 'loot_gelo_9', x: -140, z: 18, insideHouseId: 'house_warehouse_west', kind: 'gelo' },
    { id: 'loot_64', x: -42, z: 140, insideHouseId: 'house_station_south', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_65', x: -38, z: 142, insideHouseId: 'house_station_south', kind: 'ammo' },
    { id: 'loot_66', x: 64, z: 136, insideHouseId: 'house_villa_se', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_67', x: 68, z: 138, insideHouseId: 'house_villa_se', kind: 'medkit' },
    { id: 'loot_68', x: -132, z: -40, insideHouseId: 'house_tower_nw2', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_69', x: -128, z: -38, insideHouseId: 'house_tower_nw2', kind: 'armor' },
    { id: 'loot_70', x: 64, z: -12, insideHouseId: 'house_barracks_center', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_71', x: 68, z: -10, insideHouseId: 'house_barracks_center', kind: 'ammo' },
    { id: 'loot_gelo_10', x: 66, z: -14, insideHouseId: 'house_barracks_center', kind: 'gelo' },
    { id: 'loot_72', x: 98, z: 114, insideHouseId: 'house_tower_se', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_73', x: 102, z: 116, insideHouseId: 'house_tower_se', kind: 'medkit' },
    // Loot das casas novas (2026-12-09) — mesmos pontos de server.js.
    // AJUSTE DE COLISÃO (merge 2026-12-09): loot da Torre de Rádio deslocado
    // junto com a casa, de (36,-88) para (36,-96): (35,-89)->(35,-97), (38,-86)->(38,-94).
    { id: 'loot_farm_1', x: -47, z: -96, insideHouseId: 'house_farmacia_nw', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_farm_2', x: -44, z: -94, insideHouseId: 'house_farmacia_nw', kind: 'medkit' },
    { id: 'loot_farm_3', x: -48, z: -98, insideHouseId: 'house_farmacia_nw', kind: 'armor' },
    { id: 'loot_bomb_1', x: 94, z: -15, insideHouseId: 'house_bombeiros_east', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_bomb_2', x: 98, z: -12, insideHouseId: 'house_bombeiros_east', kind: 'medkit' },
    { id: 'loot_bomb_3', x: 95, z: -17, insideHouseId: 'house_bombeiros_east', kind: 'gelo' },
    { id: 'loot_igreja_1', x: -31, z: 45, insideHouseId: 'house_igreja_center', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_igreja_2', x: -28, z: 48, insideHouseId: 'house_igreja_center', kind: 'ammo' },
    { id: 'loot_radio_1', x: 35, z: -97, insideHouseId: 'house_radio_north', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_radio_2', x: 38, z: -94, insideHouseId: 'house_radio_north', kind: 'medkit' },
    { id: 'loot_scope_1', x: -14, z: 11, insideHouseId: 'house_villa_center', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_2', x: 20, z: -11, insideHouseId: 'house_cafe_center', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_3', x: -2, z: -107, insideHouseId: 'house_barracks_north', kind: 'scope', scopeId: 'scope_awm' },
    { id: 'loot_scope_4', x: 18, z: 117, insideHouseId: 'house_harbor_south', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_5', x: -110, z: -13, insideHouseId: 'house_farm_west', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_6', x: 114, z: 19, insideHouseId: 'house_east_outpost', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_7', x: 80, z: -85, insideHouseId: 'house_hill_cabin', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_8', x: -56, z: -57, insideHouseId: 'house_tower_north', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_9', x: 30, z: 35, insideHouseId: 'house_shop_center', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_10', x: 60, z: 53, insideHouseId: 'house_station_east', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_11', x: -70, z: 67, insideHouseId: 'house_tower_south', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_12', x: 54, z: -57, insideHouseId: 'house_warehouse_ne', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'loot_scope_13', x: -86, z: -61, insideHouseId: 'house_villa_nw', kind: 'scope', scopeId: 'scope_1x' },
    { id: 'loot_scope_14', x: 90, z: 79, insideHouseId: 'house_cabin_se', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_15', x: -50, z: 53, insideHouseId: 'house_shop_west', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_16', x: 64, z: 89, insideHouseId: 'house_barracks_se', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_17', x: 120, z: -51, insideHouseId: 'house_cabin_ne', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_18', x: -116, z: 59, insideHouseId: 'house_villa_beach', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_19', x: 40, z: -117, insideHouseId: 'house_warehouse_north', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_20', x: -36, z: 89, insideHouseId: 'house_ruin_wall', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_21', x: -126, z: -77, insideHouseId: 'house_tower_west', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_22', x: -88, z: -121, insideHouseId: 'house_villa_north', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'loot_scope_23', x: -38, z: -139, insideHouseId: 'house_tower_north2', kind: 'scope', scopeId: 'scope_6x' },
    { id: 'loot_scope_24', x: 122, z: -91, insideHouseId: 'house_shop_ne', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_25', x: 152, z: -13, insideHouseId: 'house_cabin_east', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_26', x: -138, z: 21, insideHouseId: 'house_warehouse_west', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_27', x: -38, z: 141, insideHouseId: 'house_station_south', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_28', x: 68, z: 137, insideHouseId: 'house_villa_se', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_29', x: -128, z: -39, insideHouseId: 'house_tower_nw2', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_30', x: 68, z: -11, insideHouseId: 'house_barracks_center', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'loot_scope_31', x: 102, z: 115, insideHouseId: 'house_tower_se', kind: 'scope', scopeId: 'scope_6x' },
    { id: 'loot_scope_32', x: 187, z: 46, insideHouseId: 'house_tower_ring_e', kind: 'scope', scopeId: 'scope_6x' },
    { id: 'loot_scope_33', x: -183, z: -44, insideHouseId: 'house_tower_ring_w', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'loot_scope_34', x: 47, z: 196, insideHouseId: 'house_villa_ring_s', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_35', x: -43, z: -194, insideHouseId: 'house_cabin_ring_n', kind: 'scope', scopeId: 'scope_1x' },
    { id: 'loot_scope_36', x: 152, z: 136, insideHouseId: 'house_shop_ring_se', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_37', x: -148, z: 136, insideHouseId: 'house_warehouse_ring_sw', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_38', x: 137, z: -164, insideHouseId: 'house_station_ring_ne', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_39', x: -163, z: -134, insideHouseId: 'house_barracks_ring_nw', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_scope_open_1', x: 10, z: -46, kind: 'scope', scopeId: 'scope_1x' },
    { id: 'loot_scope_open_2', x: -50, z: 8, kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_open_3', x: 56, z: -4, kind: 'scope', scopeId: 'scope_1x' },
    { id: 'loot_scope_open_4', x: -6, z: 60, kind: 'scope', scopeId: 'scope_2x' },
    { id: 'loot_scope_open_5', x: -62, z: -60, kind: 'scope', scopeId: 'scope_3x' },
    { id: 'loot_scope_open_6', x: 62, z: 64, kind: 'scope', scopeId: 'scope_1x' },
    // Base Aérea (norte) — pátio aberto entre hangares, torre e aviões
    { id: 'loot_scope_air_1', x: 65, z: -154, insideHouseId: 'house_airfield_north', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'loot_74', x: 183, z: 44, insideHouseId: 'house_tower_ring_e', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_75', x: 187, z: 47, insideHouseId: 'house_tower_ring_e', kind: 'medkit' },
    { id: 'loot_76', x: 185, z: 43, insideHouseId: 'house_tower_ring_e', kind: 'armor' },
    { id: 'loot_77', x: -187, z: -46, insideHouseId: 'house_tower_ring_w', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_78', x: -183, z: -43, insideHouseId: 'house_tower_ring_w', kind: 'medkit' },
    { id: 'loot_79', x: -185, z: -47, insideHouseId: 'house_tower_ring_w', kind: 'armor' },
    { id: 'loot_80', x: 43, z: 194, insideHouseId: 'house_villa_ring_s', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_81', x: 47, z: 197, insideHouseId: 'house_villa_ring_s', kind: 'medkit' },
    { id: 'loot_82', x: 45, z: 193, insideHouseId: 'house_villa_ring_s', kind: 'armor' },
    { id: 'loot_83', x: -47, z: -196, insideHouseId: 'house_cabin_ring_n', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_84', x: -43, z: -193, insideHouseId: 'house_cabin_ring_n', kind: 'medkit' },
    { id: 'loot_85', x: -45, z: -197, insideHouseId: 'house_cabin_ring_n', kind: 'armor' },
    { id: 'loot_86', x: 148, z: 134, insideHouseId: 'house_shop_ring_se', kind: 'weapon', weaponId: 'spas12' },
    { id: 'loot_87', x: 152, z: 137, insideHouseId: 'house_shop_ring_se', kind: 'medkit' },
    { id: 'loot_88', x: 150, z: 133, insideHouseId: 'house_shop_ring_se', kind: 'armor' },
    { id: 'loot_89', x: -152, z: 134, insideHouseId: 'house_warehouse_ring_sw', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_90', x: -148, z: 137, insideHouseId: 'house_warehouse_ring_sw', kind: 'medkit' },
    { id: 'loot_91', x: -150, z: 133, insideHouseId: 'house_warehouse_ring_sw', kind: 'armor' },
    { id: 'loot_92', x: 133, z: -166, insideHouseId: 'house_station_ring_ne', kind: 'weapon', weaponId: 'vector' },
    { id: 'loot_93', x: 137, z: -163, insideHouseId: 'house_station_ring_ne', kind: 'medkit' },
    { id: 'loot_94', x: 135, z: -167, insideHouseId: 'house_station_ring_ne', kind: 'armor' },
    { id: 'loot_95', x: -167, z: -136, insideHouseId: 'house_barracks_ring_nw', kind: 'weapon', weaponId: 'akm' },
    { id: 'loot_96', x: -163, z: -133, insideHouseId: 'house_barracks_ring_nw', kind: 'medkit' },
    { id: 'loot_97', x: -165, z: -137, insideHouseId: 'house_barracks_ring_nw', kind: 'armor' },
    // Base Aérea (norte) — pátio aberto entre hangares, torre e aviões
    { id: 'loot_air_1', x: 70, z: -164, insideHouseId: 'house_airfield_north', kind: 'weapon', weaponId: 'm416' },
    { id: 'loot_air_2', x: 38, z: -158, insideHouseId: 'house_airfield_north', kind: 'weapon', weaponId: 'awm' },
    { id: 'loot_air_3', x: 59, z: -157, insideHouseId: 'house_airfield_north', kind: 'medkit' },
    { id: 'loot_air_4', x: 73, z: -151, insideHouseId: 'house_airfield_north', kind: 'armor' },
    { id: 'loot_air_5', x: 36, z: -167, insideHouseId: 'house_airfield_north', kind: 'gelo' },
    { id: 'loot_air_6', x: 39, z: -161, insideHouseId: 'house_airfield_north', kind: 'ammo' },
];
export const JUMP_PADS = [
    { id: 'jpad_center_n', x: 6, z: -26, yaw: 0, label: 'Jump Pad Central' },
    { id: 'jpad_center_s', x: -8, z: 32, yaw: Math.PI, label: 'Jump Pad Sul' },
    { id: 'jpad_north', x: 18, z: -96, yaw: Math.PI * 0.8, label: 'Jump Pad Quartel' },
    { id: 'jpad_south', x: -16, z: 102, yaw: -Math.PI * 0.15, label: 'Jump Pad Porto' },
    { id: 'jpad_west', x: -88, z: 22, yaw: -Math.PI * 0.5, label: 'Jump Pad Oeste' },
    { id: 'jpad_east', x: 86, z: -24, yaw: Math.PI * 0.5, label: 'Jump Pad Leste' },
];
export const CANYON_HOUSES = [
    {
        id: 'canyon_oasis_station',
        name: 'Estação Oásis',
        style: 'villa',
        x: -14,
        z: -18,
        width: 14,
        depth: 11,
        wallHeight: 3.8,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [
            { side: 'S', offset: 0, width: 2.5, height: 2.6 },
            { side: 'E', offset: 1.0, width: 2.3, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: -3.0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3.0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 },
        ],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_east_hangar',
        name: 'Hangar Cânion',
        style: 'warehouse',
        x: 24,
        z: 24,
        width: 15,
        depth: 11,
        wallHeight: 4.2,
        wallColor: 0xc29b70,
        roofColor: 0x78350f,
        floorColor: 0x57534e,
        doors: [
            { side: 'W', offset: 0, width: 3.0, height: 2.8 },
            { side: 'N', offset: -2.5, width: 2.5, height: 2.7 },
        ],
        windows: [
            { side: 'S', offset: 0, width: 3.0, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
        ],
    },
    {
        id: 'canyon_refinery',
        name: 'Refinaria Norte',
        style: 'warehouse',
        x: 6,
        z: -104,
        width: 16,
        depth: 12,
        wallHeight: 4.3,
        wallColor: 0x9c7860,
        roofColor: 0x451a03,
        floorColor: 0x44403c,
        doors: [
            { side: 'S', offset: -3.2, width: 2.6, height: 2.8 },
            { side: 'S', offset: 3.2, width: 2.6, height: 2.8 },
            { side: 'W', offset: 0, width: 2.5, height: 2.7 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 3.0, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
        ],
    },
    {
        id: 'canyon_south_bunker',
        name: 'Bunker Sul',
        style: 'barracks',
        x: -12,
        z: 112,
        width: 15,
        depth: 11,
        wallHeight: 3.9,
        wallColor: 0xa89178,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [
            { side: 'N', offset: 0, width: 2.8, height: 2.7 },
            { side: 'E', offset: 0, width: 2.4, height: 2.7 },
        ],
        windows: [
            { side: 'S', offset: -3.0, width: 2.4, sillHeight: 1.1, height: 1.3 },
            { side: 'S', offset: 3.0, width: 2.4, sillHeight: 1.1, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.1, height: 1.3 },
        ],
        interiorDivider: 'z',
    },
    {
        id: 'canyon_fort_rubro',
        name: 'Forte Rubro',
        style: 'barracks',
        x: 112,
        z: -16,
        width: 15,
        depth: 11,
        wallHeight: 4.0,
        wallColor: 0xb4533c,
        roofColor: 0x431407,
        floorColor: 0x5c4033,
        doors: [
            { side: 'W', offset: -2.0, width: 2.5, height: 2.7 },
            { side: 'W', offset: 2.2, width: 2.5, height: 2.7 },
            { side: 'S', offset: 0, width: 2.4, height: 2.7 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 2.8, sillHeight: 1.1, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
        ],
        interiorDivider: 'z',
    },
    {
        id: 'canyon_dune_outpost',
        name: 'Posto Duna',
        style: 'cabin',
        x: -110,
        z: 16,
        width: 12,
        depth: 10,
        wallHeight: 3.6,
        wallColor: 0xb68657,
        roofColor: 0x713f12,
        floorColor: 0x6b4c35,
        doors: [
            { side: 'E', offset: 0, width: 2.4, height: 2.6 },
            { side: 'N', offset: -2.0, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'S', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'canyon_mesa_lookout',
        name: 'Mirante Mesa',
        style: 'villa',
        x: -82,
        z: -78,
        width: 12,
        depth: 10,
        wallHeight: 3.7,
        wallColor: 0xd6b08c,
        roofColor: 0x7c2d12,
        floorColor: 0x78553a,
        doors: [
            { side: 'S', offset: 0, width: 2.4, height: 2.6 },
            { side: 'E', offset: 0, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'canyon_tower_nw',
        name: 'Torre de Vigia Norte',
        style: 'tower',
        x: -58,
        z: -58,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0xa89a80,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'canyon_shop_oasis',
        name: 'Loja do Oásis',
        style: 'shop',
        x: 34,
        z: -40,
        width: 13,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 },
            { side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_station_post',
        name: 'Posto do Cânion',
        style: 'station',
        x: 70,
        z: 20,
        width: 16,
        depth: 12,
        wallHeight: 4.6,
        wallColor: 0xc29b70,
        roofColor: 0x78350f,
        floorColor: 0x57534e,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.0 },
            { side: 'S', offset: 3, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'canyon_tower_south',
        name: 'Torre de Vigia Sul',
        style: 'tower',
        x: -72,
        z: 66,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0xa89a80,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'canyon_warehouse',
        name: 'Galpão do Cânion',
        style: 'warehouse',
        x: 52,
        z: -58,
        width: 17,
        depth: 12,
        wallHeight: 4.8,
        wallColor: 0x9c7860,
        roofColor: 0x451a03,
        floorColor: 0x44403c,
        doors: [{ side: 'W', offset: 0, width: 3.2, height: 3.0 },
            { side: 'S', offset: -4, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'canyon_villa',
        name: 'Vila do Cânion',
        style: 'villa',
        x: -88,
        z: 40,
        width: 13,
        depth: 10,
        wallHeight: 3.8,
        wallColor: 0xd6b08c,
        roofColor: 0x7c2d12,
        floorColor: 0x78553a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 },
            { side: 'E', offset: 0, width: 2.2, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_cabin',
        name: 'Cabana do Deserto',
        style: 'cabin',
        x: 88,
        z: -78,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0xb68657,
        roofColor: 0x713f12,
        floorColor: 0x6b4c35,
        doors: [{ side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 },
            { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
            { side: 'S', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'canyon_shop_market',
        name: 'Mercado do Cânion',
        style: 'shop',
        x: -52,
        z: 52,
        width: 14,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 },
            { side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_barracks',
        name: 'Quartel do Cânion',
        style: 'barracks',
        x: 62,
        z: -88,
        width: 15,
        depth: 11,
        wallHeight: 3.9,
        wallColor: 0xa89178,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'N', offset: 0, width: 2.5, height: 2.7 },
            { side: 'W', offset: 0, width: 2.5, height: 2.7 }],
        windows: [{ side: 'S', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.1, height: 1.3 }],
        interiorDivider: 'z',
    },
    {
        id: 'canyon_ruin_wall',
        name: 'Muro em Ruínas',
        style: 'barracks',
        x: -38,
        z: 88,
        width: 10,
        depth: 3,
        wallHeight: 2.0,
        wallColor: 0xa89178,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [],
        windows: [],
    },
    // Novas construções — 2ª leva (2026-12-09): +8 casas no Cânion Rubro
    {
        id: 'canyon_villa_west',
        name: 'Vila Oeste do Cânion',
        style: 'villa',
        x: -138,
        z: -60,
        width: 13,
        depth: 10,
        wallHeight: 3.8,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [{ side: 'S', offset: 0, width: 2.5, height: 2.6 }, { side: 'E', offset: 1.0, width: 2.3, height: 2.6 }],
        windows: [{ side: 'N', offset: -3.0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'N', offset: 3.0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_tower_oasis',
        name: 'Torre de Vigia do Oásis',
        style: 'tower',
        x: -12,
        z: 60,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0xa89a80,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'canyon_shop_south',
        name: 'Mercado Sul do Cânion',
        style: 'shop',
        x: 104,
        z: 110,
        width: 14,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xd9a066,
        roofColor: 0x7c2d12,
        floorColor: 0x6b4c35,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 }, { side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 }, { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_cabin_east',
        name: 'Cabana do Cânion Leste',
        style: 'cabin',
        x: 130,
        z: 78,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0xb68657,
        roofColor: 0x713f12,
        floorColor: 0x6b4c35,
        doors: [{ side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 }, { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 }, { side: 'S', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'canyon_warehouse_south',
        name: 'Galpão Sul do Cânion',
        style: 'warehouse',
        x: -92,
        z: 120,
        width: 16,
        depth: 12,
        wallHeight: 4.8,
        wallColor: 0x9c7860,
        roofColor: 0x451a03,
        floorColor: 0x44403c,
        doors: [{ side: 'W', offset: 0, width: 3.2, height: 3.0 }, { side: 'S', offset: -4, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 }, { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'canyon_station_north',
        name: 'Posto Norte do Cânion',
        style: 'station',
        x: 54,
        z: -130,
        width: 15,
        depth: 11,
        wallHeight: 4.6,
        wallColor: 0xc29b70,
        roofColor: 0x78350f,
        floorColor: 0x57534e,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.0 }, { side: 'S', offset: 3, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 }, { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'canyon_villa_north',
        name: 'Vila Norte do Cânion',
        style: 'villa',
        x: -56,
        z: -140,
        width: 12,
        depth: 10,
        wallHeight: 3.7,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [{ side: 'E', offset: 0, width: 2.4, height: 2.6 }, { side: 'N', offset: 2, width: 2.2, height: 2.6 }],
        windows: [{ side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 }, { side: 'S', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_tower_east',
        name: 'Torre de Vigia Leste',
        style: 'tower',
        x: 138,
        z: -62,
        width: 7,
        depth: 7,
        wallHeight: 6.8,
        wallColor: 0xa89a80,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'E', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }, { side: 'S', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }, { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.4 }],
    },
    // --- Casas novas no Cânion (2026-12-09, mesmos estilos novos).
    // AJUSTES DE COLISÃO (merge 2026-12-09): os Bombeiros estavam em (-96,-30),
    // com o canto sul a 4 m do canal do oásis (rio) — movidos para (-96,-26).
    // A Igreja estava em (100,60), com o canal do oásis passando DENTRO do
    // footprint (centro do rio a 3,8 m do centro da casa) — movida para (100,70).
    {
        id: 'canyon_farmacia',
        name: 'Farmácia do Cânion',
        style: 'farmacia',
        x: -40,
        z: -96,
        width: 11,
        depth: 9,
        wallHeight: 3.6,
        wallColor: 0xe8f5e9,
        roofColor: 0x166534,
        floorColor: 0x78553a,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 },
            { side: 'E', offset: 0, width: 2.0, sillHeight: 1.0, height: 1.3 }],
    },
    {
        id: 'canyon_bombeiros',
        name: 'Bombeiros do Cânion',
        style: 'bombeiros',
        x: -96,
        z: -26,
        width: 16,
        depth: 12,
        wallHeight: 4.6,
        wallColor: 0xb91c1c,
        roofColor: 0x7f1d1d,
        floorColor: 0x475569,
        doors: [{ side: 'E', offset: 0, width: 3.4, height: 3.2 },
            { side: 'S', offset: 3, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
            { side: 'W', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'canyon_igreja',
        name: 'Igreja do Cânion',
        style: 'igreja',
        x: 100,
        z: 70,
        width: 10,
        depth: 12,
        wallHeight: 5.2,
        wallColor: 0xf5f0e6,
        roofColor: 0x78350f,
        floorColor: 0x78553a,
        doors: [{ side: 'S', offset: 0, width: 2.6, height: 3.0 }],
        windows: [{ side: 'W', offset: 0, width: 1.6, sillHeight: 1.6, height: 2.0 },
            { side: 'E', offset: 0, width: 1.6, sillHeight: 1.6, height: 2.0 },
            { side: 'N', offset: 0, width: 1.6, sillHeight: 1.6, height: 2.0 }],
    },
    {
        id: 'canyon_tower_ring_e',
        name: 'Torre do Anel Leste',
        style: 'tower',
        x: 170,
        z: 30,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0xa89a80,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'canyon_tower_ring_w',
        name: 'Torre do Anel Oeste',
        style: 'tower',
        x: -170,
        z: -30,
        width: 8,
        depth: 8,
        wallHeight: 7.4,
        wallColor: 0xa89a80,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [{ side: 'S', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.2, sillHeight: 1.0, height: 1.4 }],
    },
    {
        id: 'canyon_villa_ring_s',
        name: 'Vila do Anel Sul',
        style: 'villa',
        x: 30,
        z: 180,
        width: 14,
        depth: 11,
        wallHeight: 3.8,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [
            { side: 'S', offset: 0, width: 2.5, height: 2.6 },
            { side: 'E', offset: 1.0, width: 2.3, height: 2.6 },
        ],
        windows: [
            { side: 'N', offset: -3.0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3.0, width: 2.2, sillHeight: 1.0, height: 1.4 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.4 },
        ],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_cabin_ring_n',
        name: 'Cabana do Anel Norte',
        style: 'cabin',
        x: -30,
        z: -180,
        width: 12,
        depth: 10,
        wallHeight: 3.6,
        wallColor: 0xb68657,
        roofColor: 0x713f12,
        floorColor: 0x6b4c35,
        doors: [
            { side: 'E', offset: 0, width: 2.4, height: 2.6 },
            { side: 'N', offset: -2.0, width: 2.2, height: 2.6 },
        ],
        windows: [
            { side: 'S', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.0, height: 1.3 },
        ],
    },
    {
        id: 'canyon_shop_ring_se',
        name: 'Mercado do Anel Sudeste',
        style: 'shop',
        x: 125,
        z: 135,
        width: 13,
        depth: 10,
        wallHeight: 4.0,
        wallColor: 0xdfb98f,
        roofColor: 0x9a3412,
        floorColor: 0x7c5a3e,
        doors: [{ side: 'S', offset: 0, width: 3.2, height: 2.8 },
            { side: 'W', offset: 0, width: 2.4, height: 2.6 }],
        windows: [{ side: 'N', offset: -3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'N', offset: 3, width: 2.4, sillHeight: 1.0, height: 1.4 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.0, height: 1.4 }],
        interiorDivider: 'x',
    },
    {
        id: 'canyon_warehouse_ring_nw',
        name: 'Galpão do Anel Noroeste',
        style: 'warehouse',
        x: -125,
        z: -135,
        width: 15,
        depth: 11,
        wallHeight: 4.2,
        wallColor: 0xc29b70,
        roofColor: 0x78350f,
        floorColor: 0x57534e,
        doors: [
            { side: 'W', offset: 0, width: 3.0, height: 2.8 },
            { side: 'N', offset: -2.5, width: 2.5, height: 2.7 },
        ],
        windows: [
            { side: 'S', offset: 0, width: 3.0, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.6, sillHeight: 1.2, height: 1.3 },
        ],
    },
    {
        id: 'canyon_station_ring_ne',
        name: 'Posto do Anel Nordeste',
        style: 'station',
        x: 185,
        z: -95,
        width: 16,
        depth: 12,
        wallHeight: 4.6,
        wallColor: 0xc29b70,
        roofColor: 0x78350f,
        floorColor: 0x57534e,
        doors: [{ side: 'W', offset: 0, width: 3.4, height: 3.0 },
            { side: 'S', offset: 3, width: 2.6, height: 2.7 }],
        windows: [{ side: 'N', offset: 0, width: 3.2, sillHeight: 1.2, height: 1.3 },
            { side: 'E', offset: 0, width: 2.8, sillHeight: 1.2, height: 1.3 }],
    },
    {
        id: 'canyon_barracks_ring_sw',
        name: 'Quartel do Anel Sudoeste',
        style: 'barracks',
        x: -185,
        z: 95,
        width: 15,
        depth: 11,
        wallHeight: 3.9,
        wallColor: 0xa89178,
        roofColor: 0x574c41,
        floorColor: 0x44403c,
        doors: [
            { side: 'N', offset: 0, width: 2.8, height: 2.7 },
            { side: 'E', offset: 0, width: 2.4, height: 2.7 },
        ],
        windows: [
            { side: 'S', offset: -3.0, width: 2.4, sillHeight: 1.1, height: 1.3 },
            { side: 'S', offset: 3.0, width: 2.4, sillHeight: 1.1, height: 1.3 },
            { side: 'W', offset: 0, width: 2.4, sillHeight: 1.1, height: 1.3 },
        ],
        interiorDivider: 'z',
    },
    {
        // BASE AÉREA (2026-12-10, "Military Airfield" by vinish.dev, CC BY 4.0,
        // enviado pelo Gilberto): marco no sul do Cânion, na beira do mapa.
        // Mesmo kit da Ilha (pátio aberto de 90×90 m, escala 0,45).
        id: 'house_airfield_south',
        name: 'Base Aérea',
        style: 'airfield',
        x: -60,
        z: 180,
        width: 90,
        depth: 90,
        wallHeight: 10,
        wallColor: 0x8a7a5f,
        roofColor: 0x57534e,
        floorColor: 0x57534e,
        doors: [],
        windows: [],
    },
];
export const CANYON_ROADS = [
    { x1: 0, z1: -142, x2: 0, z2: 142, width: 8.5 },
    { x1: -142, z1: 0, x2: 142, z2: 0, width: 8.5 },
    { x1: 0, z1: -78, x2: -82, z2: -78, width: 6.5 },
    { x1: 0, z1: 24, x2: 24, z2: 24, width: 6.5 },
];
export const CANYON_VEHICLES = [
    { id: 'cveh_buggy_center', type: 'buggy', x: 7, z: -12, yaw: Math.PI * 0.25 },
    { id: 'cveh_jeep_east', type: 'jeep', x: 88, z: -6, yaw: -Math.PI * 0.5 },
    { id: 'cveh_suv_west', type: 'suv', x: -88, z: 6, yaw: Math.PI * 0.5 },
    { id: 'cveh_sedan_north', type: 'sedan', x: -8, z: -88, yaw: Math.PI },
    { id: 'cveh_buggy_south', type: 'buggy', x: 8, z: 96, yaw: 0 },
    // Novos (2026-12-09, Kenney Car Kit 3.1, CC0): esportivo e caminhonete.
    { id: 'cveh_sport_center', type: 'sport', x: 40, z: -10, yaw: -Math.PI * 0.5 },
    { id: 'cveh_pickup_west', type: 'pickup', x: -60, z: 30, yaw: Math.PI * 0.5 },
];
export const CANYON_LOOT_SPAWNS = [
    // Estação Oásis
    { id: 'cloot_1', x: -17, z: -18, insideHouseId: 'canyon_oasis_station', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_2', x: -11, z: -20, insideHouseId: 'canyon_oasis_station', kind: 'medkit' },
    { id: 'cloot_3', x: -13, z: -15, insideHouseId: 'canyon_oasis_station', kind: 'armor' },
    { id: 'cloot_gelo_1', x: -15, z: -14, insideHouseId: 'canyon_oasis_station', kind: 'gelo' },
    // Hangar Cânion
    { id: 'cloot_4', x: 24, z: 24, insideHouseId: 'canyon_east_hangar', kind: 'weapon', weaponId: 'spas12' },
    { id: 'cloot_5', x: 27, z: 26, insideHouseId: 'canyon_east_hangar', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_6', x: 21, z: 22, insideHouseId: 'canyon_east_hangar', kind: 'ammo' },
    { id: 'cloot_gelo_2', x: 23, z: 27, insideHouseId: 'canyon_east_hangar', kind: 'gelo' },
    // Refinaria Norte
    { id: 'cloot_7', x: 3, z: -104, insideHouseId: 'canyon_refinery', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_8', x: 9, z: -104, insideHouseId: 'canyon_refinery', kind: 'weapon', weaponId: 'awm' },
    { id: 'cloot_9', x: 6, z: -101, insideHouseId: 'canyon_refinery', kind: 'armor' },
    { id: 'cloot_10', x: 6, z: -107, insideHouseId: 'canyon_refinery', kind: 'medkit' },
    { id: 'cloot_gelo_3', x: 9, z: -107, insideHouseId: 'canyon_refinery', kind: 'gelo' },
    // Bunker Sul
    { id: 'cloot_11', x: -12, z: 112, insideHouseId: 'canyon_south_bunker', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_12', x: -15, z: 114, insideHouseId: 'canyon_south_bunker', kind: 'weapon', weaponId: 'spas12' },
    { id: 'cloot_13', x: -9, z: 110, insideHouseId: 'canyon_south_bunker', kind: 'medkit' },
    { id: 'cloot_14', x: -14, z: 109, insideHouseId: 'canyon_south_bunker', kind: 'armor' },
    // Forte Rubro
    { id: 'cloot_15', x: 112, z: -16, insideHouseId: 'canyon_fort_rubro', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_16', x: 115, z: -14, insideHouseId: 'canyon_fort_rubro', kind: 'armor' },
    { id: 'cloot_17', x: 109, z: -18, insideHouseId: 'canyon_fort_rubro', kind: 'medkit' },
    { id: 'cloot_gelo_4', x: 112, z: -19, insideHouseId: 'canyon_fort_rubro', kind: 'gelo' },
    // Posto Duna
    { id: 'cloot_18', x: -110, z: 16, insideHouseId: 'canyon_dune_outpost', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_19', x: -112, z: 18, insideHouseId: 'canyon_dune_outpost', kind: 'medkit' },
    { id: 'cloot_20', x: -108, z: 14, insideHouseId: 'canyon_dune_outpost', kind: 'ammo' },
    // Mirante Mesa
    { id: 'cloot_21', x: -82, z: -78, insideHouseId: 'canyon_mesa_lookout', kind: 'weapon', weaponId: 'awm' },
    { id: 'cloot_22', x: -84, z: -76, insideHouseId: 'canyon_mesa_lookout', kind: 'medkit' },
    { id: 'cloot_gelo_5', x: -80, z: -80, insideHouseId: 'canyon_mesa_lookout', kind: 'gelo' },
    // Outdoor canyon caches
    { id: 'cloot_23', x: 6, z: -48, kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_24', x: -52, z: -6, kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_25', x: 54, z: 6, kind: 'medkit' },
    { id: 'cloot_26', x: 8, z: 58, kind: 'armor' },
    { id: 'cloot_27', x: 62, z: -58, kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_28', x: -62, z: 62, kind: 'weapon', weaponId: 'spas12' },
    { id: 'cloot_gelo_6', x: -6, z: 12, kind: 'gelo' },
    { id: 'cloot_frag_1', x: -12, z: -17, insideHouseId: 'canyon_oasis_station', kind: 'frag' },
    { id: 'cloot_smoke_1', x: 25, z: 21, insideHouseId: 'canyon_east_hangar', kind: 'smoke' },
    { id: 'cloot_uav_1', x: 4, z: -107, insideHouseId: 'canyon_refinery', kind: 'uav' },
    { id: 'cloot_frag_2', x: 114, z: -17, insideHouseId: 'canyon_fort_rubro', kind: 'frag' },
    { id: 'cloot_smoke_2', x: -10, z: 114, insideHouseId: 'canyon_south_bunker', kind: 'smoke' },
    { id: 'cloot_uav_2', x: -83, z: -80, insideHouseId: 'canyon_mesa_lookout', kind: 'uav' },
    { id: 'cloot_frag_3', x: 14, z: -4, kind: 'frag' },
    { id: 'cloot_smoke_3', x: -34, z: 28, kind: 'smoke' },
    // Novas construções (2026-12-09)
    { id: 'cloot_29', x: -60, z: -58, insideHouseId: 'canyon_tower_nw', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_30', x: -56, z: -56, insideHouseId: 'canyon_tower_nw', kind: 'medkit' },
    { id: 'cloot_31', x: 32, z: -40, insideHouseId: 'canyon_shop_oasis', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_32', x: 36, z: -38, insideHouseId: 'canyon_shop_oasis', kind: 'armor' },
    { id: 'cloot_gelo_7', x: 35, z: -42, insideHouseId: 'canyon_shop_oasis', kind: 'gelo' },
    { id: 'cloot_33', x: 68, z: 20, insideHouseId: 'canyon_station_post', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_34', x: 72, z: 22, insideHouseId: 'canyon_station_post', kind: 'ammo' },
    { id: 'cloot_35', x: -74, z: 66, insideHouseId: 'canyon_tower_south', kind: 'weapon', weaponId: 'spas12' },
    { id: 'cloot_36', x: -70, z: 68, insideHouseId: 'canyon_tower_south', kind: 'medkit' },
    { id: 'cloot_37', x: 50, z: -58, insideHouseId: 'canyon_warehouse', kind: 'weapon', weaponId: 'awm' },
    { id: 'cloot_38', x: 54, z: -56, insideHouseId: 'canyon_warehouse', kind: 'armor' },
    { id: 'cloot_39', x: -90, z: 40, insideHouseId: 'canyon_villa', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_40', x: -86, z: 42, insideHouseId: 'canyon_villa', kind: 'medkit' },
    { id: 'cloot_41', x: 86, z: -78, insideHouseId: 'canyon_cabin', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_gelo_8', x: 90, z: -76, insideHouseId: 'canyon_cabin', kind: 'gelo' },
    { id: 'cloot_42', x: -54, z: 52, insideHouseId: 'canyon_shop_market', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_43', x: -50, z: 54, insideHouseId: 'canyon_shop_market', kind: 'armor' },
    { id: 'cloot_44', x: 60, z: -88, insideHouseId: 'canyon_barracks', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_45', x: 64, z: -86, insideHouseId: 'canyon_barracks', kind: 'medkit' },
    // Novas construções — 2ª leva (2026-12-09): loot dentro das casas novas
    { id: 'cloot_46', x: -140, z: -60, insideHouseId: 'canyon_villa_west', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_47', x: -136, z: -58, insideHouseId: 'canyon_villa_west', kind: 'medkit' },
    { id: 'cloot_gelo_9', x: -138, z: -62, insideHouseId: 'canyon_villa_west', kind: 'gelo' },
    { id: 'cloot_48', x: -14, z: 60, insideHouseId: 'canyon_tower_oasis', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_49', x: -10, z: 62, insideHouseId: 'canyon_tower_oasis', kind: 'armor' },
    { id: 'cloot_50', x: 102, z: 110, insideHouseId: 'canyon_shop_south', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_51', x: 106, z: 112, insideHouseId: 'canyon_shop_south', kind: 'ammo' },
    { id: 'cloot_52', x: 128, z: 78, insideHouseId: 'canyon_cabin_east', kind: 'weapon', weaponId: 'spas12' },
    { id: 'cloot_53', x: 132, z: 80, insideHouseId: 'canyon_cabin_east', kind: 'medkit' },
    { id: 'cloot_54', x: -94, z: 120, insideHouseId: 'canyon_warehouse_south', kind: 'weapon', weaponId: 'awm' },
    { id: 'cloot_55', x: -90, z: 122, insideHouseId: 'canyon_warehouse_south', kind: 'armor' },
    { id: 'cloot_56', x: 52, z: -130, insideHouseId: 'canyon_station_north', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_57', x: 56, z: -128, insideHouseId: 'canyon_station_north', kind: 'ammo' },
    { id: 'cloot_gelo_10', x: 54, z: -132, insideHouseId: 'canyon_station_north', kind: 'gelo' },
    { id: 'cloot_58', x: -58, z: -140, insideHouseId: 'canyon_villa_north', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_59', x: -54, z: -138, insideHouseId: 'canyon_villa_north', kind: 'medkit' },
    { id: 'cloot_60', x: 136, z: -62, insideHouseId: 'canyon_tower_east', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_61', x: 140, z: -60, insideHouseId: 'canyon_tower_east', kind: 'armor' },
    // Loot das casas novas no Cânion (2026-12-09).
    // AJUSTE DE COLISÃO (merge 2026-12-09): loot dos Bombeiros e da Igreja
    // deslocado junto com as casas — Bombeiros (-96,-30)->(-96,-26):
    // (-97,-31)->(-97,-27), (-94,-28)->(-94,-24); Igreja (100,60)->(100,70):
    // (99,59)->(99,69), (102,62)->(102,72).
    { id: 'cloot_farm_1', x: -41, z: -96, insideHouseId: 'canyon_farmacia', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_farm_2', x: -38, z: -94, insideHouseId: 'canyon_farmacia', kind: 'medkit' },
    { id: 'cloot_bomb_1', x: -97, z: -27, insideHouseId: 'canyon_bombeiros', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_bomb_2', x: -94, z: -24, insideHouseId: 'canyon_bombeiros', kind: 'armor' },
    { id: 'cloot_igreja_1', x: 99, z: 69, insideHouseId: 'canyon_igreja', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_igreja_2', x: 102, z: 72, insideHouseId: 'canyon_igreja', kind: 'medkit' },
    // Base Aérea (sul) — pátio aberto entre hangares, torre e aviões
    { id: 'cloot_air_1', x: -40, z: 186, insideHouseId: 'house_airfield_south', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_air_2', x: -72, z: 192, insideHouseId: 'house_airfield_south', kind: 'weapon', weaponId: 'awm' },
    { id: 'cloot_air_3', x: -51, z: 193, insideHouseId: 'house_airfield_south', kind: 'medkit' },
    { id: 'cloot_air_4', x: -37, z: 199, insideHouseId: 'house_airfield_south', kind: 'armor' },
    { id: 'cloot_air_5', x: -74, z: 183, insideHouseId: 'house_airfield_south', kind: 'gelo' },
    { id: 'cloot_air_6', x: -71, z: 189, insideHouseId: 'house_airfield_south', kind: 'ammo' },
    { id: 'cloot_scope_air_1', x: -45, z: 196, insideHouseId: 'house_airfield_south', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_1', x: -12, z: -17, insideHouseId: 'canyon_oasis_station', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_2', x: 26, z: 25, insideHouseId: 'canyon_east_hangar', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_3', x: 8, z: -103, insideHouseId: 'canyon_refinery', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_4', x: -10, z: 113, insideHouseId: 'canyon_south_bunker', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_5', x: 114, z: -15, insideHouseId: 'canyon_fort_rubro', kind: 'scope', scopeId: 'scope_awm' },
    { id: 'cloot_scope_6', x: -108, z: 17, insideHouseId: 'canyon_dune_outpost', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_7', x: -80, z: -77, insideHouseId: 'canyon_mesa_lookout', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'cloot_scope_8', x: -56, z: -57, insideHouseId: 'canyon_tower_nw', kind: 'scope', scopeId: 'scope_6x' },
    { id: 'cloot_scope_9', x: 36, z: -39, insideHouseId: 'canyon_shop_oasis', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_10', x: 72, z: 21, insideHouseId: 'canyon_station_post', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_11', x: -70, z: 67, insideHouseId: 'canyon_tower_south', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_12', x: 54, z: -57, insideHouseId: 'canyon_warehouse', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'cloot_scope_13', x: -86, z: 41, insideHouseId: 'canyon_villa', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_14', x: 90, z: -77, insideHouseId: 'canyon_cabin', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_15', x: -50, z: 53, insideHouseId: 'canyon_shop_market', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_16', x: 64, z: -87, insideHouseId: 'canyon_barracks', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'cloot_scope_17', x: -36, z: 89, insideHouseId: 'canyon_ruin_wall', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_18', x: -136, z: -59, insideHouseId: 'canyon_villa_west', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_19', x: -10, z: 61, insideHouseId: 'canyon_tower_oasis', kind: 'scope', scopeId: 'scope_1x' },
    { id: 'cloot_scope_20', x: 106, z: 111, insideHouseId: 'canyon_shop_south', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_21', x: 132, z: 79, insideHouseId: 'canyon_cabin_east', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_22', x: -90, z: 121, insideHouseId: 'canyon_warehouse_south', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_23', x: 56, z: -129, insideHouseId: 'canyon_station_north', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_24', x: -54, z: -139, insideHouseId: 'canyon_villa_north', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_25', x: 140, z: -61, insideHouseId: 'canyon_tower_east', kind: 'scope', scopeId: 'scope_6x' },
    { id: 'cloot_scope_26', x: 172, z: 31, insideHouseId: 'canyon_tower_ring_e', kind: 'scope', scopeId: 'scope_6x' },
    { id: 'cloot_scope_27', x: -168, z: -29, insideHouseId: 'canyon_tower_ring_w', kind: 'scope', scopeId: 'scope_5x' },
    { id: 'cloot_scope_28', x: 32, z: 181, insideHouseId: 'canyon_villa_ring_s', kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_scope_29', x: -28, z: -179, insideHouseId: 'canyon_cabin_ring_n', kind: 'scope', scopeId: 'scope_1x' },
    { id: 'cloot_scope_30', x: 127, z: 136, insideHouseId: 'canyon_shop_ring_se', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_31', x: -123, z: -134, insideHouseId: 'canyon_warehouse_ring_nw', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_32', x: 187, z: -94, insideHouseId: 'canyon_station_ring_ne', kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_33', x: -183, z: 96, insideHouseId: 'canyon_barracks_ring_sw', kind: 'scope', scopeId: 'scope_4x' },
    { id: 'cloot_scope_open_1', x: 12, z: -22, kind: 'scope', scopeId: 'scope_1x' },
    { id: 'cloot_scope_open_2', x: -14, z: 38, kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_open_3', x: 84, z: 22, kind: 'scope', scopeId: 'scope_1x' },
    { id: 'cloot_scope_open_4', x: -86, z: -14, kind: 'scope', scopeId: 'scope_2x' },
    { id: 'cloot_scope_open_5', x: 20, z: 98, kind: 'scope', scopeId: 'scope_1x' },
    { id: 'cloot_scope_open_6', x: -18, z: -92, kind: 'scope', scopeId: 'scope_3x' },
    { id: 'cloot_62', x: 168, z: 29, insideHouseId: 'canyon_tower_ring_e', kind: 'weapon', weaponId: 'awm' },
    { id: 'cloot_63', x: 172, z: 32, insideHouseId: 'canyon_tower_ring_e', kind: 'medkit' },
    { id: 'cloot_64', x: 170, z: 28, insideHouseId: 'canyon_tower_ring_e', kind: 'armor' },
    { id: 'cloot_65', x: -172, z: -31, insideHouseId: 'canyon_tower_ring_w', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_66', x: -168, z: -28, insideHouseId: 'canyon_tower_ring_w', kind: 'medkit' },
    { id: 'cloot_67', x: -170, z: -32, insideHouseId: 'canyon_tower_ring_w', kind: 'armor' },
    { id: 'cloot_68', x: 28, z: 179, insideHouseId: 'canyon_villa_ring_s', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_69', x: 32, z: 182, insideHouseId: 'canyon_villa_ring_s', kind: 'medkit' },
    { id: 'cloot_70', x: 30, z: 178, insideHouseId: 'canyon_villa_ring_s', kind: 'armor' },
    { id: 'cloot_71', x: -32, z: -181, insideHouseId: 'canyon_cabin_ring_n', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_72', x: -28, z: -178, insideHouseId: 'canyon_cabin_ring_n', kind: 'medkit' },
    { id: 'cloot_73', x: -30, z: -182, insideHouseId: 'canyon_cabin_ring_n', kind: 'armor' },
    { id: 'cloot_74', x: 123, z: 134, insideHouseId: 'canyon_shop_ring_se', kind: 'weapon', weaponId: 'spas12' },
    { id: 'cloot_75', x: 127, z: 137, insideHouseId: 'canyon_shop_ring_se', kind: 'medkit' },
    { id: 'cloot_76', x: 125, z: 133, insideHouseId: 'canyon_shop_ring_se', kind: 'armor' },
    { id: 'cloot_77', x: -127, z: -136, insideHouseId: 'canyon_warehouse_ring_nw', kind: 'weapon', weaponId: 'm416' },
    { id: 'cloot_78', x: -123, z: -133, insideHouseId: 'canyon_warehouse_ring_nw', kind: 'medkit' },
    { id: 'cloot_79', x: -125, z: -137, insideHouseId: 'canyon_warehouse_ring_nw', kind: 'armor' },
    { id: 'cloot_80', x: 183, z: -96, insideHouseId: 'canyon_station_ring_ne', kind: 'weapon', weaponId: 'vector' },
    { id: 'cloot_81', x: 187, z: -93, insideHouseId: 'canyon_station_ring_ne', kind: 'medkit' },
    { id: 'cloot_82', x: 185, z: -97, insideHouseId: 'canyon_station_ring_ne', kind: 'armor' },
    { id: 'cloot_83', x: -187, z: 94, insideHouseId: 'canyon_barracks_ring_sw', kind: 'weapon', weaponId: 'akm' },
    { id: 'cloot_84', x: -183, z: 97, insideHouseId: 'canyon_barracks_ring_sw', kind: 'medkit' },
    { id: 'cloot_85', x: -185, z: 93, insideHouseId: 'canyon_barracks_ring_sw', kind: 'armor' },
];
export const CANYON_JUMP_PADS = [
    { id: 'cjpad_center', x: 12, z: -22, yaw: 0, label: 'Jump Pad Oásis' },
    { id: 'cjpad_south', x: -14, z: 38, yaw: Math.PI, label: 'Jump Pad Sul' },
    { id: 'cjpad_north', x: -18, z: -92, yaw: Math.PI * 0.85, label: 'Jump Pad Refinaria' },
    { id: 'cjpad_bunker', x: 20, z: 98, yaw: -Math.PI * 0.2, label: 'Jump Pad Bunker' },
    { id: 'cjpad_west', x: -86, z: -14, yaw: -Math.PI * 0.5, label: 'Jump Pad Duna' },
    { id: 'cjpad_east', x: 84, z: 22, yaw: Math.PI * 0.5, label: 'Jump Pad Forte' },
];
export function getMapHouses(mapId = 'ilha_aurora') {
    return mapId === 'canyon_rubro' ? CANYON_HOUSES : HOUSES;
}
export function getMapRoads(mapId = 'ilha_aurora') {
    return mapId === 'canyon_rubro' ? CANYON_ROADS : ROADS;
}
export function getMapJumpPads(mapId = 'ilha_aurora') {
    return mapId === 'canyon_rubro' ? CANYON_JUMP_PADS : JUMP_PADS;
}
function distToSegment(px, pz, x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq === 0)
        return Math.hypot(px - x1, pz - z1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
    return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}
export function canyonOasisChannelZ(x) {
    return Math.sin(x * 0.021) * 28 + x * 0.24 + 8;
}
export function isOnRoad(x, z, mapId = 'ilha_aurora') {
    const roads = getMapRoads(mapId);
    for (const r of roads) {
        if (distToSegment(x, z, r.x1, r.z1, r.x2, r.z2) <= r.width * 0.5) {
            return true;
        }
    }
    return false;
}
export function isInsideHousePad(x, z, pad = 4, mapId = 'ilha_aurora') {
    const houses = getMapHouses(mapId);
    for (const h of houses) {
        if (Math.abs(x - h.x) <= h.width * 0.5 + pad &&
            Math.abs(z - h.z) <= h.depth * 0.5 + pad) {
            return h;
        }
    }
    return null;
}
/**
 * Determines the exact walkable surface at world (x, z) for contextual footstep audio.
 */
export function surfaceAt(x, z, mapId = 'ilha_aurora') {
    const houses = getMapHouses(mapId);
    for (const h of houses) {
        if (Math.abs(x - h.x) <= h.width * 0.5 &&
            Math.abs(z - h.z) <= h.depth * 0.5) {
            return h.style === 'villa' || h.style === 'cabin' ? 'wood' : 'indoor_concrete';
        }
    }
    const gy = groundHeightAt(x, z, mapId);
    if (WATER_LEVEL - gy > 0.08) {
        return 'water';
    }
    if (isOnRoad(x, z, mapId)) {
        return 'asphalt';
    }
    if (mapId === 'canyon_rubro') {
        return 'sand';
    }
    if (gy < -0.45) {
        return 'sand';
    }
    return 'grass';
}
function groundHeightCanyon(x, z) {
    const r = Math.hypot(x, z);
    // Rolling desert dunes and stratified rock ridges
    let h = Math.sin(x * 0.025 + 0.6) * Math.cos(z * 0.024) * 2.6 +
        Math.cos(x * 0.052 - z * 0.036) * 1.15 +
        0.85;
    // Northwest red-rock Mesa plateau (Mirante Mesa)
    const nwMesaDist = Math.hypot(x + 82, z + 78);
    if (nwMesaDist < 48) {
        const t = 1 - nwMesaDist / 48;
        const flatPlateau = Math.min(1, t * 1.45);
        h += flatPlateau * flatPlateau * 4.8;
    }
    // Southeast sandstone ridge
    const seMesaDist = Math.hypot(x - 94, z - 86);
    if (seMesaDist < 46) {
        const t = 1 - seMesaDist / 46;
        h += t * t * 3.8;
    }
    // Central winding Oasis Gorge channel (drops below WATER_LEVEL away from bridges)
    const riverZ = canyonOasisChannelZ(x);
    const riverDist = Math.abs(z - riverZ);
    if (riverDist < 17) {
        const rt = 1 - riverDist / 17;
        h -= rt * rt * 3.8;
    }
    // Smoothly flatten & bridge roads so highways are drivable across the canyon & oasis
    let roadFactor = 1;
    for (const road of CANYON_ROADS) {
        const d = distToSegment(x, z, road.x1, road.z1, road.x2, road.z2);
        if (d < road.width * 0.5 + 8) {
            const f = Math.max(0, (d - road.width * 0.5) / 8);
            roadFactor = Math.min(roadFactor, f * f * (3 - 2 * f));
        }
    }
    const roadBridgeBase = 0.65;
    h = roadBridgeBase * (1 - roadFactor) + h * roadFactor;
    // Flatten completely around each canyon compound pad
    for (const house of CANYON_HOUSES) {
        const dx = Math.max(0, Math.abs(x - house.x) - house.width * 0.5 - 3);
        const dz = Math.max(0, Math.abs(z - house.z) - house.depth * 0.5 - 3);
        const d = Math.hypot(dx, dz);
        if (d < 10) {
            const baseElev = house.id === 'canyon_mesa_lookout' ? 5.2 : 0.45;
            const blend = d / 10;
            const smooth = blend * blend * (3 - 2 * blend);
            h = baseElev * (1 - smooth) + h * smooth;
        }
    }
    // Towering Red-Rock Canyon Perimeter Cliffs surrounding the desert basin
    if (r > 206) {
        const t = Math.min(1, (r - 206) / 38);
        const rise = t * t * (3 - 2 * t);
        const cliffNoise = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.4;
        h = h * (1 - rise) + (11.5 + cliffNoise) * rise;
    }
    return h;
}
/**
 * QUEDA NA TERRA (2026-12-10, pedido do Gilberto: "bota os players e os
 * NPC com mods para cair na Terra porque tá caindo na água") — a Ilha
 * Aurora é cercada de água e tem baías que entram até r ~40 (27% da área
 * em r <= 225 é água); o Cânion tem o canal do oásis (~5% água). Terra =
 * chão acima do nível da água, com margem, e dentro da área jogável
 * (r <= 225). O servidor usa para sortear o ponto inicial da queda e o
 * ponto de pouso dos bots; o cliente usa para não deixar o jogador voar
 * para o mar DURANTE a queda (só na queda — depois de pousar, andar até
 * a água e nadar continua liberado, como antes).
 */
export function isLandPoint(x, z, mapId = 'ilha_aurora') {
    if (!Number.isFinite(x) || !Number.isFinite(z))
        return false;
    if (Math.hypot(x, z) > 225)
        return false;
    return groundHeightAt(x, z, mapId) > WATER_LEVEL + 0.1;
}
/** Ponto de terra mais próximo (busca em anéis ao redor de x,z). */
export function nearestLandPoint(x, z, mapId = 'ilha_aurora') {
    if (isLandPoint(x, z, mapId))
        return { x, z };
    for (const r of [5, 10, 15, 20, 30, 45, 60, 90, 130]) {
        for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            const nx = x + Math.cos(ang) * r;
            const nz = z + Math.sin(ang) * r;
            if (isLandPoint(nx, nz, mapId))
                return { x: nx, z: nz };
        }
    }
    return { x: 0, z: 0 }; // centro do mapa é terra nos dois mapas
}
/**
 * Deterministic terrain elevation used by both Three.js terrain mesh and server/client physics.
 * Flattened smoothly around houses and roads so houses sit flush on level foundations.
 */
export function groundHeightAt(x, z, mapId = 'ilha_aurora') {
    if (mapId === 'canyon_rubro') {
        return groundHeightCanyon(x, z);
    }
    const r = Math.hypot(x, z);
    // Rolling hills using smooth harmonic waves
    let h = Math.sin(x * 0.022) * Math.cos(z * 0.022) * 3.4 +
        Math.sin(x * 0.048 + 1.2) * Math.sin(z * 0.042 + 0.5) * 1.3 +
        Math.cos((x + z) * 0.015) * 1.6;
    // Elevate northeast hill for Mirante Colina
    const hillDist = Math.hypot(x - 78, z + 86);
    if (hillDist < 48) {
        const t = 1 - hillDist / 48;
        h += t * t * 4.5;
    }
    // Smoothly flatten near roads
    let roadFactor = 1;
    for (const road of ROADS) {
        const d = distToSegment(x, z, road.x1, road.z1, road.x2, road.z2);
        if (d < road.width * 0.5 + 8) {
            const f = Math.max(0, (d - road.width * 0.5) / 8);
            roadFactor = Math.min(roadFactor, f * f * (3 - 2 * f));
        }
    }
    h *= 0.25 + 0.75 * roadFactor;
    // Flatten completely around each house pad to its deterministic base elevation
    for (const house of HOUSES) {
        const dx = Math.max(0, Math.abs(x - house.x) - house.width * 0.5 - 3);
        const dz = Math.max(0, Math.abs(z - house.z) - house.depth * 0.5 - 3);
        const d = Math.hypot(dx, dz);
        if (d < 10) {
            const baseElev = house.id === 'house_hill_cabin' ? 4.2 : 0.25;
            const blend = d / 10;
            const smooth = blend * blend * (3 - 2 * blend);
            h = baseElev * (1 - smooth) + h * smooth;
        }
    }
    // Coastal beach & ocean drop-off at island perimeter (deep enough for swimming & sinking vehicles)
    if (r > 200) {
        const t = Math.min(1, (r - 200) / 36);
        const drop = t * t * (3 - 2 * t);
        h = h * (1 - drop) + -3.5 * drop;
    }
    return h;
}
/**
 * Generates exact AABB wall colliders for every house with doorway gaps!
 * Used identically by server physics/LOS and client collision resolution.
 */
// BASE AÉREA — blocos sólidos (2026-12-10, "Military Airfield" by
// vinish.dev, CC BY 4.0). O GLB tem 200×200 m e entra em escala 0,45
// (90×90 m, mesma escala de models.ts AIRFIELD_GLB_SCALE). Cada linha é
// [dx, dz, hw, hd, altura] em coordenadas LOCAIS do GLB (× 0,45 + centro
// da casa = mundo). As construções grandes são blocos sólidos: o jogador
// NÃO entra nos hangares/abrigos (a porta do hangar é só visual) e o
// loot fica no pátio aberto entre elas. Peças giradas no GLB (abrigos
// 90°, jatos 45°) já entram com a caixa girada (meios-lados trocados ou
// ampliados). Caixas sobrepostas (ex.: avião dentro do hangar) são
// descartadas — só entra a maior.
export const AIRFIELD_GLB_SCALE = 0.45;
function airfieldSolidBoxes(h, baseY) {
    const s = AIRFIELD_GLB_SCALE;
    const boxes = [
        [-38, 48, 18.7, 15.6, 6.8], // Hangar 0
        [2, 48, 18.7, 15.6, 6.8], // Hangar 1
        [34, 44, 8.6, 5.1, 10.1], // Torre de controle
        [52, 50, 7.5, 5.5, 3.0], // Galpão dos bombeiros
        [81, 0, 18.4, 17.5, 4.6], // Abrigo de aeronave 1 (girado 90°)
        [81, 40, 18.4, 17.5, 4.6], // Abrigo de aeronave 2 (girado 90°)
        [-84, 78, 4.6, 10.3, 1.8], // Tanques de combustível (3 juntos)
        [25, 13, 14.8, 12.8, 4.0], // Avião de carga estacionado
        [-22, 6, 4.8, 8.4, 2.2], // Caça multifunção 1
        [-42, 6, 4.8, 8.4, 2.2], // Caça multifunção 2
        [-48, -25, 10.3, 10.3, 2.1], // Jato de ataque (girado 45°)
        [70, 40, 8.6, 4.3, 2.2], // Interceptador delta (girado 90°)
        [-31, 14, 4.0, 4.0, 1.5], // Caminhão reabastecedor (girado 45°)
        [-66, 64, 1.5, 4.4, 2.1], // Tanque de combustível 6x6
        [-13, 9, 1.2, 2.3, 1.0], // Gerador de solo
    ];
    return boxes.map(([dx, dz, hw, hd, height]) => ({
        minX: h.x + dx * s - hw * s,
        maxX: h.x + dx * s + hw * s,
        minZ: h.z + dz * s - hd * s,
        maxZ: h.z + dz * s + hd * s,
        minY: baseY - 0.3,
        maxY: baseY + height,
    }));
}
export function buildHouseWallColliders(houses = HOUSES, mapId = 'ilha_aurora') {
    const colliders = [];
    const wallT = 0.44;
    for (const h of houses) {
        const baseY = groundHeightAt(h.x, h.z, mapId);
        const hw = h.width * 0.5;
        const hd = h.depth * 0.5;
        const minY = baseY - 0.3;
        const topY = baseY + h.wallHeight + 0.08;
        // Base Aérea: pátio aberto — sem parede de perímetro; só os blocos
        // sólidos das construções (hangares, torre, abrigos, tanques, aviões).
        if (h.style === 'airfield') {
            colliders.push(...airfieldSolidBoxes(h, baseY));
            continue;
        }
        const addSegmentedWall = (side, length, fixedCoord, isHorizontal) => {
            const doors = h.doors
                .filter((d) => d.side === side)
                .sort((a, b) => a.offset - b.offset);
            const startPad = isHorizontal ? wallT * 0.5 : 0;
            let cursor = -length * 0.5 - startPad;
            const endLimit = length * 0.5 + startPad;
            for (const door of doors) {
                const gapStart = door.offset - door.width * 0.5;
                const gapEnd = door.offset + door.width * 0.5;
                if (gapStart > cursor + 0.05) {
                    if (isHorizontal) {
                        colliders.push({
                            minX: h.x + cursor,
                            maxX: h.x + gapStart,
                            minZ: fixedCoord - wallT * 0.5,
                            maxZ: fixedCoord + wallT * 0.5,
                            minY,
                            maxY: topY,
                        });
                    }
                    else {
                        colliders.push({
                            minX: fixedCoord - wallT * 0.5,
                            maxX: fixedCoord + wallT * 0.5,
                            minZ: h.z + cursor,
                            maxZ: h.z + gapStart,
                            minY,
                            maxY: topY,
                        });
                    }
                }
                cursor = Math.max(cursor, gapEnd);
            }
            if (cursor < endLimit - 0.05) {
                if (isHorizontal) {
                    colliders.push({
                        minX: h.x + cursor,
                        maxX: h.x + endLimit,
                        minZ: fixedCoord - wallT * 0.5,
                        maxZ: fixedCoord + wallT * 0.5,
                        minY,
                        maxY: topY,
                    });
                }
                else {
                    colliders.push({
                        minX: fixedCoord - wallT * 0.5,
                        maxX: fixedCoord + wallT * 0.5,
                        minZ: h.z + cursor,
                        maxZ: h.z + endLimit,
                        minY,
                        maxY: topY,
                    });
                }
            }
        };
        addSegmentedWall('N', h.width, h.z - hd, true);
        addSegmentedWall('S', h.width, h.z + hd, true);
        addSegmentedWall('W', h.depth, h.x - hw, false);
        addSegmentedWall('E', h.depth, h.x + hw, false);
        // Interior divider with central doorway
        if (h.interiorDivider === 'x') {
            colliders.push({
                minX: h.x - wallT * 0.42,
                maxX: h.x + wallT * 0.42,
                minZ: h.z - hd,
                maxZ: h.z - 1.3,
                minY,
                maxY: topY,
            });
            colliders.push({
                minX: h.x - wallT * 0.42,
                maxX: h.x + wallT * 0.42,
                minZ: h.z + 1.3,
                maxZ: h.z + hd,
                minY,
                maxY: topY,
            });
        }
        else if (h.interiorDivider === 'z') {
            colliders.push({
                minX: h.x - hw,
                maxX: h.x - 1.3,
                minZ: h.z - wallT * 0.42,
                maxZ: h.z + wallT * 0.42,
                minY,
                maxY: topY,
            });
            colliders.push({
                minX: h.x + 1.3,
                maxX: h.x + hw,
                minZ: h.z - wallT * 0.42,
                maxZ: h.z + wallT * 0.42,
                minY,
                maxY: topY,
            });
        }
    }
    return colliders;
}
/**
 * Generates bullet-only house colliders (door lintels, ceilings, roofs, and floor slabs)
 * so projectiles and sightlines cannot pierce roofs or upper doorways while players walk freely.
 */
export function buildHouseBulletColliders(houses = HOUSES, mapId = 'ilha_aurora') {
    const colliders = [];
    const wallT = 0.44;
    for (const h of houses) {
        const baseY = groundHeightAt(h.x, h.z, mapId);
        const hw = h.width * 0.5;
        const hd = h.depth * 0.5;
        const topY = baseY + h.wallHeight;
        // Base Aérea: sem laje de telhado sobre o pátio (céu aberto) — só os
        // blocos sólidos, para o tiro bater na torre/hangares e não no vazio.
        if (h.style === 'airfield') {
            colliders.push(...airfieldSolidBoxes(h, baseY));
            continue;
        }
        // Doorway upper wall lintels
        for (const door of h.doors) {
            const lintelMinY = baseY + door.height;
            if (lintelMinY >= topY - 0.05)
                continue;
            if (door.side === 'N' || door.side === 'S') {
                const zPos = door.side === 'N' ? h.z - hd : h.z + hd;
                colliders.push({
                    minX: h.x + door.offset - door.width * 0.5,
                    maxX: h.x + door.offset + door.width * 0.5,
                    minZ: zPos - wallT * 0.5,
                    maxZ: zPos + wallT * 0.5,
                    minY: lintelMinY,
                    maxY: topY + 0.12,
                });
            }
            else {
                const xPos = door.side === 'W' ? h.x - hw : h.x + hw;
                colliders.push({
                    minX: xPos - wallT * 0.5,
                    maxX: xPos + wallT * 0.5,
                    minZ: h.z + door.offset - door.width * 0.5,
                    maxZ: h.z + door.offset + door.width * 0.5,
                    minY: lintelMinY,
                    maxY: topY + 0.12,
                });
            }
        }
        // Interior divider doorway lintel
        if (h.interiorDivider === 'x') {
            colliders.push({
                minX: h.x - wallT * 0.42,
                maxX: h.x + wallT * 0.42,
                minZ: h.z - 1.3,
                maxZ: h.z + 1.3,
                minY: baseY + 2.6,
                maxY: topY + 0.1,
            });
        }
        else if (h.interiorDivider === 'z') {
            colliders.push({
                minX: h.x - 1.3,
                maxX: h.x + 1.3,
                minZ: h.z - wallT * 0.42,
                maxZ: h.z + wallT * 0.42,
                minY: baseY + 2.6,
                maxY: topY + 0.1,
            });
        }
        // Roof / Ceiling overhang slab
        colliders.push({
            minX: h.x - hw - 0.55,
            maxX: h.x + hw + 0.55,
            minZ: h.z - hd - 0.55,
            maxZ: h.z + hd + 0.55,
            minY: topY - 0.08,
            maxY: topY + (h.style === 'warehouse' || h.style === 'barracks' ? 0.45 : 0.72),
        });
        // Upper pitched roof ridge tier for villas & cabins
        if (h.style !== 'warehouse' && h.style !== 'barracks' && h.style !== 'tower' && h.style !== 'shop' && h.style !== 'station') {
            colliders.push({
                minX: h.x - hw * 0.56,
                maxX: h.x + hw * 0.56,
                minZ: h.z - hd * 0.56,
                maxZ: h.z + hd * 0.56,
                minY: topY + 0.72,
                maxY: topY + 1.65,
            });
        }
        // Solid interior foundation slab
        colliders.push({
            minX: h.x - hw - 0.25,
            maxX: h.x + hw + 0.25,
            minZ: h.z - hd - 0.25,
            maxZ: h.z + hd + 0.25,
            minY: baseY - 0.35,
            maxY: baseY + 0.12,
        });
    }
    return colliders;
}
export const HOUSE_WALL_COLLIDERS = buildHouseWallColliders(HOUSES, 'ilha_aurora');
export const HOUSE_BULLET_COLLIDERS = buildHouseBulletColliders(HOUSES, 'ilha_aurora');
export function isPointUnderHouseRoof(x, y, z, mapId = 'ilha_aurora') {
    const houses = getMapHouses(mapId);
    for (const h of houses) {
        if (h.style === 'airfield')
            continue; // Base Aérea: pátio aberto, céu aberto — sem abrigo da zona vermelha
        if (Math.abs(x - h.x) <= h.width * 0.5 + 0.35 && Math.abs(z - h.z) <= h.depth * 0.5 + 0.35) {
            const baseY = groundHeightAt(h.x, h.z, mapId);
            if (y >= baseY - 0.5 && y <= baseY + h.wallHeight + 0.4) {
                return true;
            }
        }
    }
    return false;
}
function seededRand(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}
export function generateFoliageAndRocks(mapId = 'ilha_aurora') {
    const rand = seededRand(mapId === 'canyon_rubro' ? 20269911 : 20261120);
    const trees = [];
    const rocks = [];
    if (mapId === 'canyon_rubro') {
        // Oasis palms along river banks & hardy desert pines on plateaus
        for (let i = 0; i < 165; i++) {
            const angle = rand() * Math.PI * 2;
            const dist = 20 + rand() * 150;
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (isOnRoad(x, z, mapId))
                continue;
            if (isInsideHousePad(x, z, 6, mapId))
                continue;
            const y = groundHeightAt(x, z, mapId);
            if (y < WATER_LEVEL + 0.25)
                continue;
            const riverDist = Math.abs(z - canyonOasisChannelZ(x));
            if (riverDist < 22) {
                trees.push({ x, z, scale: 0.9 + rand() * 0.42, kind: 'palm' });
            }
            else if (rand() > 0.35) {
                trees.push({ x, z, scale: 0.75 + rand() * 0.38, kind: 'pine' });
            }
        }
        // Prominent sandstone boulders across canyon floor & mesa slopes
        for (let i = 0; i < 130; i++) {
            const angle = rand() * Math.PI * 2;
            const dist = 18 + rand() * 158;
            const x = Math.cos(angle) * dist;
            const z = Math.sin(angle) * dist;
            if (isOnRoad(x, z, mapId))
                continue;
            if (isInsideHousePad(x, z, 5, mapId))
                continue;
            const y = groundHeightAt(x, z, mapId);
            if (y < WATER_LEVEL + 0.15)
                continue;
            rocks.push({
                x,
                z,
                scale: 0.85 + rand() * 1.65,
                rotY: rand() * Math.PI * 2,
            });
        }
        return { trees, rocks };
    }
    for (let i = 0; i < 240; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 24 + rand() * 165;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (isOnRoad(x, z, mapId))
            continue;
        if (isInsideHousePad(x, z, 6, mapId))
            continue;
        const y = groundHeightAt(x, z, mapId);
        if (y < 0.2)
            continue;
        const kind = dist > 152 ? 'palm' : y > 2.2 ? 'pine' : rand() > 0.45 ? 'oak' : 'pine';
        trees.push({
            x,
            z,
            scale: 0.85 + rand() * 0.45,
            kind,
        });
    }
    for (let i = 0; i < 95; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 20 + rand() * 175;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (isOnRoad(x, z, mapId))
            continue;
        if (isInsideHousePad(x, z, 5, mapId))
            continue;
        rocks.push({
            x,
            z,
            scale: 0.7 + rand() * 1.4,
            rotY: rand() * Math.PI * 2,
        });
    }
    return { trees, rocks };
}
export function generateMovableProps(mapId = 'ilha_aurora') {
    const rand = seededRand(mapId === 'canyon_rubro' ? 774411 : 998877);
    const props = [];
    const kinds = ['barrel', 'crate', 'cone'];
    // Scatter around road shoulders and house yards
    for (let i = 0; i < 64; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 10 + rand() * 145;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (isInsideHousePad(x, z, 1.2, mapId))
            continue;
        const y = groundHeightAt(x, z, mapId);
        if (y < 0.1)
            continue;
        props.push({
            x,
            z,
            kind: isOnRoad(x, z, mapId) ? 'cone' : kinds[i % 2],
        });
    }
    if (mapId === 'ilha_aurora') {
        // Highlight props near central plaza & helipad
        props.push({ x: 4.5, z: 22.5, kind: 'barrel' }, { x: -3.2, z: 22.8, kind: 'crate' }, { x: 3.4, z: 12.0, kind: 'cone' }, { x: -3.4, z: -12.0, kind: 'cone' }, { x: -11.0, z: 16.5, kind: 'barrel' }, { x: 12.0, z: -6.5, kind: 'crate' });
    }
    else {
        props.push({ x: -8.5, z: -11.5, kind: 'barrel' }, { x: 15.0, z: 18.0, kind: 'crate' }, { x: 3.6, z: -28.0, kind: 'cone' }, { x: -3.6, z: 32.0, kind: 'cone' });
    }
    return props;
}
export const WORLD_PROPS = generateFoliageAndRocks('ilha_aurora');
export const PROP_SPAWNS = generateMovableProps('ilha_aurora');
export const MAP_WORLDS = {
    ilha_aurora: {
        mapId: 'ilha_aurora',
        houses: HOUSES,
        roads: ROADS,
        jumpPads: JUMP_PADS,
        initialVehicles: INITIAL_VEHICLES,
        lootSpawns: LOOT_SPAWNS,
        worldProps: WORLD_PROPS,
        propSpawns: PROP_SPAWNS,
        wallColliders: HOUSE_WALL_COLLIDERS,
        bulletColliders: HOUSE_BULLET_COLLIDERS,
        boundsRadius: 244,
    },
    canyon_rubro: {
        mapId: 'canyon_rubro',
        houses: CANYON_HOUSES,
        roads: CANYON_ROADS,
        jumpPads: CANYON_JUMP_PADS,
        initialVehicles: CANYON_VEHICLES,
        lootSpawns: CANYON_LOOT_SPAWNS,
        worldProps: generateFoliageAndRocks('canyon_rubro'),
        propSpawns: generateMovableProps('canyon_rubro'),
        wallColliders: buildHouseWallColliders(CANYON_HOUSES, 'canyon_rubro'),
        bulletColliders: buildHouseBulletColliders(CANYON_HOUSES, 'canyon_rubro'),
        boundsRadius: 220,
    },
};
export function getMapWorld(mapId = 'ilha_aurora') {
    return MAP_WORLDS[mapId] ?? MAP_WORLDS.ilha_aurora;
}
export function resolveCircleWallCollision(x, z, radius, isVehicle = false, mapId = 'ilha_aurora') {
    const world = getMapWorld(mapId);
    let rx = x;
    let rz = z;
    // 3 passadas (2026-12-11, NPC atravessando parede): empurrar para fora
    // de um colisor pode jogar o círculo para dentro de outro (quina,
    // batente de porta, blocos sobrepostos da Base Aérea) e a passada
    // única nunca rechecava — sobrava penetração residual de até 0,45 m.
    for (let pass = 0; pass < 3; pass++) {
        // Rock boulder collisions
        for (const rk of world.worldProps.rocks) {
            const minDist = radius + rk.scale * 0.85;
            const dx = rx - rk.x;
            const dz = rz - rk.z;
            const distSq = dx * dx + dz * dz;
            if (distSq < minDist * minDist && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const push = minDist - dist;
                rx += (dx / dist) * push;
                rz += (dz / dist) * push;
            }
        }
        // Tree trunk collisions (vehicles only get deflected by thicker mature trunks)
        for (const t of world.worldProps.trees) {
            if (isVehicle && t.scale < 1.05)
                continue;
            const trunkR = t.scale * (t.kind === 'palm' ? 0.25 : 0.34);
            const minDist = radius + trunkR;
            const dx = rx - t.x;
            const dz = rz - t.z;
            const distSq = dx * dx + dz * dz;
            if (distSq < minDist * minDist && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const push = minDist - dist;
                rx += (dx / dist) * push;
                rz += (dz / dist) * push;
            }
        }
        // Barris e caixas do cenário são sólidos (2026-12-11): antes não
        // tinham colisor nenhum e o NPC (e o jogador) atravessava. Cone é
        // pequeno e continua atravessável. Veículo (raio grande) também bate.
        for (const pr of world.propSpawns) {
            if (pr.kind === 'cone')
                continue;
            const minDist = radius + (pr.kind === 'crate' ? 0.52 : 0.42);
            const dx = rx - pr.x;
            const dz = rz - pr.z;
            const distSq = dx * dx + dz * dz;
            if (distSq < minDist * minDist && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const push = minDist - dist;
                rx += (dx / dist) * push;
                rz += (dz / dist) * push;
            }
        }
        // Paredes por ÚLTIMO em cada passada: empurrão de pedra/árvore/
        // caixa nunca pode deixar o círculo dentro da parede.
        for (const w of world.wallColliders) {
            const closestX = Math.max(w.minX, Math.min(rx, w.maxX));
            const closestZ = Math.max(w.minZ, Math.min(rz, w.maxZ));
            const dx = rx - closestX;
            const dz = rz - closestZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < radius * radius) {
                const dist = Math.sqrt(distSq);
                if (dist > 0.0001) {
                    const push = radius - dist;
                    rx += (dx / dist) * push;
                    rz += (dz / dist) * push;
                }
                else {
                    const penLeft = Math.abs(rx - w.minX);
                    const penRight = Math.abs(w.maxX - rx);
                    const penTop = Math.abs(rz - w.minZ);
                    const penBot = Math.abs(w.maxZ - rz);
                    const minPen = Math.min(penLeft, penRight, penTop, penBot);
                    if (minPen === penLeft)
                        rx = w.minX - radius;
                    else if (minPen === penRight)
                        rx = w.maxX + radius;
                    else if (minPen === penTop)
                        rz = w.minZ - radius;
                    else
                        rz = w.maxZ + radius;
                }
            }
        }
    } // fim das 3 passadas
    // Clamp inside playable perimeter (coastline on Ilha Aurora / sandstone canyon rim on Cânion Rubro)
    const r = Math.hypot(rx, rz);
    if (r > world.boundsRadius) {
        rx = (rx / r) * world.boundsRadius;
        rz = (rz / r) * world.boundsRadius;
    }
    return { x: rx, z: rz };
}
export function resolveCircleBarricades(x, z, radius, barricades) {
    let rx = x;
    let rz = z;
    for (const b of barricades) {
        if (b.hp <= 0)
            continue;
        const cos = Math.cos(b.yaw);
        const sin = Math.sin(b.yaw);
        const dx = rx - b.x;
        const dz = rz - b.z;
        // Transform into barricade local space (Three.js rotation.y: localX = cos*dx - sin*dz, localZ = sin*dx + cos*dz)
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const halfW = b.width * 0.5;
        const halfT = 0.28;
        const cx = Math.max(-halfW, Math.min(lx, halfW));
        const cz = Math.max(-halfT, Math.min(lz, halfT));
        const ox = lx - cx;
        const oz = lz - cz;
        const distSq = ox * ox + oz * oz;
        if (distSq < radius * radius) {
            let pushX = 0;
            let pushZ = 0;
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
                const push = radius - dist;
                pushX = (ox / dist) * push;
                pushZ = (oz / dist) * push;
            }
            else {
                const pW = halfW - Math.abs(lx);
                const pT = halfT - Math.abs(lz);
                if (pT <= pW) {
                    pushZ = (lz >= 0 ? 1 : -1) * (pT + radius);
                }
                else {
                    pushX = (lx >= 0 ? 1 : -1) * (pW + radius);
                }
            }
            // Rotate push back to world space
            rx += pushX * cos + pushZ * sin;
            rz += -pushX * sin + pushZ * cos;
        }
    }
    return { x: rx, z: rz };
}
export function rayBarricadeIntersect(ox, oy, oz, dx, dy, dz, b, maxDist) {
    if (b.hp <= 0)
        return null;
    const cos = Math.cos(b.yaw);
    const sin = Math.sin(b.yaw);
    const rx0 = ox - b.x;
    const rz0 = oz - b.z;
    const lox = rx0 * cos - rz0 * sin;
    const loz = rx0 * sin + rz0 * cos;
    const ldx = dx * cos - dz * sin;
    const ldz = dx * sin + dz * cos;
    const halfW = b.width * 0.5;
    const halfT = 0.28;
    let tmin = 0;
    let tmax = maxDist;
    const axes = [
        [lox, ldx, -halfW, halfW],
        [oy, dy, b.y, b.y + b.height],
        [loz, ldz, -halfT, halfT],
    ];
    for (const [o, d, minB, maxB] of axes) {
        if (Math.abs(d) < 1e-6) {
            if (o < minB || o > maxB)
                return null;
        }
        else {
            let t1 = (minB - o) / d;
            let t2 = (maxB - o) / d;
            if (t1 > t2) {
                const tmp = t1;
                t1 = t2;
                t2 = tmp;
            }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax)
                return null;
        }
    }
    return tmin >= 0 && tmin <= maxDist ? tmin : null;
}
export function rayAABBIntersect(ox, oy, oz, dx, dy, dz, minX, maxX, minY, maxY, minZ, maxZ, maxDist) {
    let tmin = 0;
    let tmax = maxDist;
    if (Math.abs(dx) < 1e-6) {
        if (ox < minX || ox > maxX)
            return null;
    }
    else {
        let t1 = (minX - ox) / dx;
        let t2 = (maxX - ox) / dx;
        if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax)
            return null;
    }
    if (Math.abs(dy) < 1e-6) {
        if (oy < minY || oy > maxY)
            return null;
    }
    else {
        let t1 = (minY - oy) / dy;
        let t2 = (maxY - oy) / dy;
        if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax)
            return null;
    }
    if (Math.abs(dz) < 1e-6) {
        if (oz < minZ || oz > maxZ)
            return null;
    }
    else {
        let t1 = (minZ - oz) / dz;
        let t2 = (maxZ - oz) / dz;
        if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax)
            return null;
    }
    return tmin >= 0 && tmin <= maxDist ? tmin : null;
}
function raySphereIntersect(ox, oy, oz, dx, dy, dz, cx, cy, cz, radius, maxDist) {
    const vx = ox - cx;
    const vy = oy - cy;
    const vz = oz - cz;
    const b = vx * dx + vy * dy + vz * dz;
    const c = vx * vx + vy * vy + vz * vz - radius * radius;
    if (c <= 0)
        return 0;
    if (b > 0)
        return null;
    const disc = b * b - c;
    if (disc < 0)
        return null;
    const t = -b - Math.sqrt(disc);
    return t >= 0 && t <= maxDist ? t : null;
}
/**
 * Raycasts against all solid house walls, door lintels, house roofs/floors, and solid rock boulders.
 * Returns the nearest hit distance <= maxDist, or null if unobstructed.
 */
export function rayHouseStructureIntersect(ox, oy, oz, dx, dy, dz, maxDist, mapId = 'ilha_aurora') {
    const world = getMapWorld(mapId);
    let best = null;
    let limit = maxDist;
    for (let i = 0; i < world.wallColliders.length; i++) {
        const w = world.wallColliders[i];
        const t = rayAABBIntersect(ox, oy, oz, dx, dy, dz, w.minX, w.maxX, w.minY, w.maxY, w.minZ, w.maxZ, limit);
        if (t !== null && t < limit) {
            limit = t;
            best = t;
        }
    }
    for (let i = 0; i < world.bulletColliders.length; i++) {
        const w = world.bulletColliders[i];
        const t = rayAABBIntersect(ox, oy, oz, dx, dy, dz, w.minX, w.maxX, w.minY, w.maxY, w.minZ, w.maxZ, limit);
        if (t !== null && t < limit) {
            limit = t;
            best = t;
        }
    }
    for (let i = 0; i < world.worldProps.rocks.length; i++) {
        const rk = world.worldProps.rocks[i];
        const cy = groundHeightAt(rk.x, rk.z, mapId) + rk.scale * 0.42;
        const t = raySphereIntersect(ox, oy, oz, dx, dy, dz, rk.x, cy, rk.z, rk.scale * 0.88, limit);
        if (t !== null && t < limit) {
            limit = t;
            best = t;
        }
    }
    return best;
}
