/** Financial values arrive as exact decimal strings. An empty field is unknown, not zero. */
export function decimalMoney(v:unknown):string|null|undefined {
 if(v===null||v==='')return null;
 if(typeof v!=='string'||!/^\d{1,12}(?:\.\d{1,2})?$/.test(v))return undefined;
 return v;
}
