export type CarId = 'ae86' | 'fc' | 'fd' | 'r32' | 'r32-low' | 'rx7-low';

export interface CarConfig {
  id: CarId;
  name: string;
  fullName: string;
  maker: string;
  code: string;
  year: string;
  color: string;
  accent: string;
  drive: string;
  power: number;
  weight: string;
  character: string;
  description: string;
  acceleration: number;
  grip: number;
  agility: number;
  stats: [number, number, number];
}

export const CARS: CarConfig[] = [
  { id: 'ae86', name: 'AE86 TRUENO', fullName: 'Sprinter Trueno', maker: 'TOYOTA', code: 'AE86', year: '1983', color: '#eeeeda', accent: '#e7e7d8', drive: 'FR', power: 130, weight: '940', character: 'THE UNDERDOG', description: 'Light on its feet. Heavy on legacy. Find your line in the car that started it all.', acceleration: 8.6, grip: 4.0, agility: 1.13, stats: [58, 96, 91] },
  { id: 'fc', name: 'SAVANNA RX-7', fullName: 'Savanna RX-7', maker: 'MAZDA', code: 'FC3S', year: '1989', color: '#e2e8e0', accent: '#cdd8e0', drive: 'FR', power: 215, weight: '1,250', character: 'THE PRECISION', description: 'A perfectly balanced rotary. Smooth inputs, clean lines, and a little calculated oversteer.', acceleration: 9.5, grip: 4.8, agility: 1.03, stats: [75, 89, 85] },
  { id: 'fd', name: 'RX-7 TYPE R', fullName: 'RX-7 Type R', maker: 'MAZDA', code: 'FD3S', year: '1991', color: '#f4cb42', accent: '#f2cf4b', drive: 'FR', power: 255, weight: '1,260', character: 'THE FIRESTARTER', description: 'Twin-turbo power with a wild side. Commit to the corner and let the rear do the talking.', acceleration: 11.1, grip: 3.7, agility: 1.09, stats: [94, 82, 97] },
  { id: 'r32', name: 'SKYLINE GT-R', fullName: 'Skyline GT-R', maker: 'NISSAN', code: 'BNR32', year: '1989', color: '#5e696d', accent: '#a2afb3', drive: 'AWD', power: 280, weight: '1,430', character: 'THE HEAVYWEIGHT', description: 'Four wheels putting power down. Planted, relentless, and ready to rewrite your limits.', acceleration: 11.6, grip: 6.2, agility: 0.9, stats: [98, 94, 67] },
  { id: 'r32-low', name: 'SKYLINE GT-R LP', fullName: 'Skyline GT-R Low Poly', maker: 'NISSAN', code: 'BNR32-LP', year: '1989', color: '#414653', accent: '#8993a4', drive: 'AWD', power: 280, weight: '1,430', character: 'THE PIXEL PERFECT', description: 'A low-poly take on the twin-turbo icon. Planted, relentless, and ready for the next corner.', acceleration: 11.6, grip: 6.2, agility: 0.9, stats: [98, 94, 67] },
  { id: 'rx7-low', name: 'SAVANNA RX-7 LP', fullName: 'Savanna RX-7 Low Poly', maker: 'MAZDA', code: 'FC3S-LP', year: '1989', color: '#f6c51b', accent: '#f2cf4b', drive: 'FR', power: 215, weight: '1,250', character: 'THE ROTARY ORIGINAL', description: 'A low-poly classic with pop-up headlights. Keep it smooth, link the corners, and let the rotary sing.', acceleration: 9.5, grip: 4.8, agility: 1.03, stats: [75, 89, 85] },
];

export const getCar = (id: CarId) => CARS.find(car => car.id === id) ?? CARS[0];
