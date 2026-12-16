// Building catalogue: display data for the 14 designs + the central tower. All numbers are SIMULATION values.
export const CATALOG = {
  CentralTower:      { name: 'Future City Tower', fn: 'Central business & government tower', h: 484, kw: 5200, cap: 24000, kind: 'office', solar: 0 },
  S1_Helix:          { name: 'Helix Tower', fn: 'Corporate headquarters', h: 264, kw: 2100, cap: 9000, kind: 'office', solar: 90 },
  S2_Prism:          { name: 'Prism Tower', fn: 'Financial centre', h: 347, kw: 2900, cap: 12000, kind: 'office', solar: 0 },
  S3_Diagrid:        { name: 'Diagrid Innovation Center', fn: 'Innovation & R&D hub', h: 266, kw: 2000, cap: 7500, kind: 'office', solar: 180 },
  S4_TerraceStack:   { name: 'Terrace Stack', fn: 'Green offices & coworking', h: 208, kw: 1500, cap: 6500, kind: 'office', solar: 260 },
  S5_Banded:         { name: 'Banded Corporate Tower', fn: 'Corporate offices', h: 225, kw: 1900, cap: 8000, kind: 'office', solar: 320 },
  S6_Needle:         { name: 'Needle Tower', fn: 'Telecom hub & observation deck', h: 394, kw: 2400, cap: 6000, kind: 'office', solar: 0 },
  S7_GatewayTwin:    { name: 'Gateway Twin Towers', fn: 'Smart government buildings', h: 234, kw: 2600, cap: 11000, kind: 'office', solar: 160 },
  S8_Crystal:        { name: 'Crystal Tower', fn: 'Advanced research laboratory', h: 191, kw: 2300, cap: 4200, kind: 'office', solar: 0 },
  R1_Slab:           { name: 'Residential Slab', fn: 'Smart residential tower', h: 101, kw: 900, cap: 3200, kind: 'resid', solar: 280 },
  R2_TwinCylinders:  { name: 'Twin Cylinder Residences', fn: 'Smart residential towers', h: 133, kw: 1250, cap: 4200, kind: 'resid', solar: 200 },
  R3_Terraced:       { name: 'Terraced Residences', fn: 'Terraced apartments', h: 76, kw: 700, cap: 2600, kind: 'resid', solar: 220 },
  C1_Mall:           { name: 'Smart Shopping Center', fn: 'Shopping & entertainment', h: 22, kw: 1700, cap: 9500, kind: 'retail', solar: 0 },
  C2_Campus:         { name: 'Business Campus', fn: 'Commercial district offices', h: 60, kw: 800, cap: 3800, kind: 'office', solar: 330 },
  C3_MixedUse:       { name: 'Mixed-Use Plaza', fn: 'Retail, offices & hotel', h: 138, kw: 1300, cap: 5200, kind: 'retail', solar: 190 },
}
export const LANDMARKS = ['CentralTower', 'S6_Needle', 'S2_Prism', 'S1_Helix', 'S3_Diagrid', 'S7_GatewayTwin', 'S8_Crystal', 'C1_Mall', 'R2_TwinCylinders']
