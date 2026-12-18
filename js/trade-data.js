export const TRADE_CORRIDORS = [
  {
    corridorId: "CORR-VN-NL",
    label: "Ho Chi Minh (VNSGN) -> Rotterdam (NLRTM)",
    originPort: "VNSGN",
    destPort: "NLRTM",
    carrierSailingHint: "PL-VNSGN-NLRTM-01 / PL-VNSGN-DEHAM-05",
    baseDrayageUsd: 340,
    exportDocFeeUsd: 115,
    insuranceRateBps: 35,
    defaultTransitDays: 24,
  },
  {
    corridorId: "CORR-SG-NL",
    label: "Singapore (SGSIN) -> Rotterdam (NLRTM)",
    originPort: "SGSIN",
    destPort: "NLRTM",
    carrierSailingHint: "PL-SGSIN-NLRTM-02",
    baseDrayageUsd: 390,
    exportDocFeeUsd: 115,
    insuranceRateBps: 30,
    defaultTransitDays: 21,
  },
  {
    corridorId: "CORR-VN-US",
    label: "Ho Chi Minh (VNSGN) -> Los Angeles (USLAX)",
    originPort: "VNSGN",
    destPort: "USLAX",
    carrierSailingHint: "PL-VNSGN-USLAX-03",
    baseDrayageUsd: 360,
    exportDocFeeUsd: 125,
    insuranceRateBps: 40,
    defaultTransitDays: 19,
  },
  {
    corridorId: "CORR-CN-DE",
    label: "Shanghai (CNSHA) -> Hamburg (DEHAM)",
    originPort: "CNSHA",
    destPort: "DEHAM",
    carrierSailingHint: "PL-CNSHA-DEHAM-04",
    baseDrayageUsd: 410,
    exportDocFeeUsd: 120,
    insuranceRateBps: 35,
    defaultTransitDays: 27,
  },
];

export const INCOTERMS = [
  { code: "FOB", name: "Free On Board", includesMainFreight: false, includesImportCustoms: false, markupUsd: 0 },
  { code: "CIF", name: "Cost, Insurance & Freight", includesMainFreight: true, includesImportCustoms: false, markupUsd: 260 },
  { code: "DDP", name: "Delivered Duty Paid", includesMainFreight: true, includesImportCustoms: true, markupUsd: 540 },
];

export const CARGO_PACKAGES = [
  { code: "20GP", name: "20ft Standard Container", handlingUsd: 190 },
  { code: "40GP", name: "40ft Standard Container", handlingUsd: 270 },
  { code: "40HC", name: "40ft High Cube Container", handlingUsd: 295 },
];

export const INITIAL_SHIPMENTS = [
  {
    bookingCode: "TM-401",
    corridorId: "CORR-VN-NL",
    incoterm: "CIF",
    containerType: "40HC",
    containerCount: 1,
    cargoValueUsd: 42000,
    hsCode: "6109.10",
    shipperCompany: "Mekong Apparel Co.",
    contactEmail: "exports@mekongapparel.example",
    totalHubFeeUsd: 1202,
    cancellationFeeUsd: 60,
    status: "confirmed",
  },
];

export const PARTNER_SITES = {
  carrier: {
    name: "PacificLine Freight",
    url: "./carrier/index.html",
    networkUrl: "https://tqthinh704.github.io/trademesh-web/carrier/pacificline_carrier",
    role: "Ocean vessel schedules, TEU availability, freight quotes, and container slot allocation",
  },
  customs: {
    name: "ASEAN Customs Desk",
    url: "./customs/index.html",
    networkUrl: "https://tqthinh704.github.io/trademesh-web/customs/asean_customs",
    role: "HS tariff rates (EVFTA/RCEP/MFN), required origin certificates (EUR.1/REX), and customs pre-checks",
  },
};

export const HUB_CONTACT = {
  company: "TradeMesh Cross-Border Export Desk",
  address: "88 Nguyen Hue, District 1, Ho Chi Minh City",
  phone: "+84-28-555-0100",
  email: "desk@trademesh-demo.example",
};
