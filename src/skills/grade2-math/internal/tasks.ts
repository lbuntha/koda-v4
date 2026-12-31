/** Each square is one editable field. Choices are values, never array indices. */
export type Diagram =
  | {kind:"clock"|"scale"|"jug"|"polygon"|"ruler"|"line"|"bars"|"groups"|"tally"|"graph"|"rectangle"|"notes"|"tiles"|"angles"|"order"|"draw"|"partition"|"trace"|"turn", data:number[]}
  | {kind:"picture", name:string};
export interface Task {
  text:string;
  answers:string[];
  choices?:string[];
  diagram?:Diagram;
}
export const task = (text:string, answers:(string|number)[], choices?:string[],diagram?:Diagram):Task =>
  ({text, answers:answers.map(String), choices, diagram});
export const numeric = (text:string,...values:number[]) => task(text,values);
export const choice = (text:string, answer:string, ...options:string[]) => task(text,[answer], options);
export const show = (t:Task, kind:Exclude<Diagram["kind"],"picture">,...data:number[]):Task => ({...t,diagram:{kind,data}});
export const picture = (t:Task,name:string):Task => ({...t,diagram:{kind:"picture",name}});
export const range = (n:number) => Array.from({length:n},(_,i)=>i);
export const language = (km:boolean) => (en:string,kh:string) => km?kh:en;
export const khDigits = (n:number) => String(n).replace(/\d/g,d=>"០១២៣៤៥៦៧៨៩"[+d]);
export const latin = (s:string) => s.replace(/[០-៩]/g,d=>String(d.charCodeAt(0)-0x17e0));
export function words(n:number,km:boolean):string {
  const low=km?"សូន្យ មួយ ពីរ បី បួន ប្រាំ ប្រាំមួយ ប្រាំពីរ ប្រាំបី ប្រាំបួន ដប់":"zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen";
  if(n<(km?11:20))return low.split(" ")[n];
  if(n===1000)return km?"មួយពាន់":"one thousand";
  const unit=n>=100?100:10, count=Math.floor(n/unit);
  const front=unit===100 ? words(count,km)+(km?"រយ":" hundred") :
    (km?"ដប់ ម្ភៃ សាមសិប សែសិប ហាសិប ហុកសិប ចិតសិប ប៉ែតសិប កៅសិប":"ten twenty thirty forty fifty sixty seventy eighty ninety").split(" ")[count-1];
  return front+(n%unit?(km?"":unit===100?" ":"-")+words(n%unit,km):"");
}
export function ordered(values:number[],desc=false):Task{
  const sorted=[...values].sort((a,b)=>desc?b-a:a-b);
  return task(values.map(()=>"□").join(desc?" > ":" < "),sorted,values.map(String));
}
export const equal = (left:number,right:number) => choice(`${left} □ ${right}`,left===right?"=":left<right?"<":">","<","=",">");
export interface Case {
  unit:number; lesson:number; variant:number; slot:number; km:boolean;
  transfer:boolean;
}
export function parts({variant,slot,km,transfer}:Case){
  const n=variant, t=language(km);
  return {n,t,slot,km,transfer,a:2+n%7,b:2+Math.floor(n/3)%6};
}
