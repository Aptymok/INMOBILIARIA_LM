export const stages=['interested','visit','negotiating','formalized','contract','closed'] as const;
export type Stage=typeof stages[number];
export const dealLabels:Record<Stage,string>={interested:'Interesado',visit:'Visita',negotiating:'Negociación',formalized:'Cliente integrado',contract:'Contrato revisado',closed:'Cerrada'};
export function money(v:unknown,positive=false){if(typeof v!=='string'||!/^\d{1,12}(\.\d{1,2})?$/.test(v))return null;const [a,b='']=v.split('.'),cents=BigInt(a)*BigInt(100)+BigInt(b.padEnd(2,'0'));if((positive&&cents===BigInt(0))||cents>BigInt("99999999999999"))return null;return String(cents/BigInt(100))+'.'+String(cents%BigInt(100)).padStart(2,'0')}
export class DealError extends Error{constructor(message:string,public status=400){super(message)}}
