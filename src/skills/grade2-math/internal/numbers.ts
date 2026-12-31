import { type Case, type Task, choice, equal, khDigits, numeric, ordered, parts, picture, show, task, words } from "./tasks";

export function numbers(c:Case):Task {
  const {n,a,b,t,km,slot,transfer}=parts(c);
  const h=1+n%8, x=h*100+b*10+a, y=10+n%10;
  const packs=t("hundreds · tens · ones","រយ · ដប់ · រាយ");
  const price=t("riel","រៀល");
  const yes=t("Yes","បាទ/ចាស"),no=t("No","ទេ");
  switch(c.unit*10+c.lesson){
    case 11:{ const k=98+n%21; return numeric(`${k}, ${k+1}, □`,k+2); }
    case 12:{ const k=195+n%5, end=200+(n%4);return numeric(`${k} + ${end-k} = □`,end); }
    case 13:{ const k=300+n%5,end=299-n%6;return numeric(`${k} − ${k-end} = □`,end); }
    case 14:{ const step=[1,5,10,20][n%4], start=h*100;return show(numeric("□",start+step*(1+n%3)),"line",start,step,1+n%3); }
    case 15:return numeric(`${100*h+90+a} + 10 = □`,100*(h+1)+a);
    case 16:{const k=transfer?100:slot===1?23:20+n%80;return numeric(`${k-1} → □ → ${k+1}`,k);}
    case 21:return numeric(`${10*h} × 10 = □ × 100`,h);
    case 22:return numeric(`${x}\n${packs}\n□ · □ · □`,h,b,a);
    case 23:{
      const v=slot===5?100*h+a:slot===4?1000:x;
      if(slot===1)return task(`${v} → □`,[khDigits(v)],[v,v+10,v-10].map(khDigits));
      if(slot===2)return numeric(`${khDigits(v)} → □`,v);
      if(slot===3)return numeric(`${words(v,km)} → □`,v);
      const tokens=v===1000?[words(1,km),t("thousand","ពាន់")]:[words(h,km),t("hundred","រយ"),words(a,km)];
      return task(`${v}\n${tokens.map(()=>"□").join(" ")}`,tokens,[...new Set([...tokens,words(9,km),words(20,km)])]);
    }
    case 24:return numeric(`${x} = □ + □ + □\n${packs}`,h*100,b*10,a);
    case 25:return numeric(`${x} = ${h-1} × 100 + □ × 10 + □`,10+b,a);
    case 26:return numeric(`${h}□${a} = ${h*100} + ${b*10} + ${a}`,b);
    case 31:return equal(x,x+(n%3-1)*[1,10,100][slot%3]);
    case 32:return ordered([x,x-2,x+8,x+1,x-11],n%2===1);
    case 33:{const d=[2,3,4,5,10][(slot-1)%5]*(n%2?1:-1),k=d>0?2*d:-6*d;return numeric(`${k}, ${k+d}, □, ${k+3*d}`,k+2*d);}
    case 34:{const d=n%2?10:100;return numeric(`${x-100}, ${x-100+d}, □`,x-100+2*d);}
    case 35:{const v=5+n%12;return show(numeric(`${t("Pairs","គូ")} □   ${t("Left","សល់")} □`,Math.floor(v/2),v%2),"groups",1,v);}
    case 36:{const d=2+n%5;return numeric(`${a}, ${a+d}, □, ${a+3*d}, □`,a+2*d,a+4*d);}
    case 41:{const v=6+n%4,w=11-v+n%4;return numeric(`${v} + ${w} = 10 + □ = □`,v+w-10,v+w);}
    case 42:return numeric(`${a} + ${a} = □`,2*a);
    case 43:return numeric(`${a} + ${a+1} = ${a} + ${a} + □ = □`,1,2*a+1);
    case 44:return numeric(`${a} + ${b} = ${b} + □ = □`,a,a+b);
    case 45:return numeric(`${a} + ${b} + ${10-a}\n${a} + □ = 10\n10 + ${b} = □`,10-a,10+b);
    case 46:return task(`${a} + ${10-a} + ${b} = □`,[10+b]);
    case 51:return numeric(`${10+a} − ${a+1+n%3} = 10 − □ = □`,1+n%3,9-n%3);
    case 52:return numeric(`${y} − ${y-a+1} = □`,a-1);
    case 53:return numeric(`${y} − ${a} = □\n${a} + □ = ${y}`,y-a,y-a);
    case 54:return numeric(`□ + ${a} = ${y}`,y-a);
    case 55:return numeric(`${a} + ${b} = ${a+b}\n${a+b} − ${b} ≠ ${a+1}\n${a+b} − ${b} = □`,a);
    case 56:return n%2?numeric(`${y} − ${a} = □`,y-a):numeric(`${a} + ${b} = □`,a+b);
    case 61:return numeric(`${a} + ${b} = □ + ${b-1}`,a+1);
    case 62:return numeric(`${a} + □ = ${a+1} + ${b}`,b+1);
    case 63:return numeric(`□ + ${a} = ${y}`,y-a);
    case 64:return numeric(`□ − ${a} = ${y}`,y+a);
    case 65:return choice(`${a} + ${b} = ${a+1} + ${b-n%2} ?`,n%2?yes:no,yes,no);
    case 66:return numeric(`□ − ${a} = ${y}\n${y} + ${a} = □`,y+a,y+a);
    case 161:return picture(numeric(`${khDigits(100*h)} ${price} = □ ${price}`,100*h),"stall");
    case 162:case 163:{
      const v=5+n%5;
      return show(numeric(`${v*100} ${price}\n500 × □ + 100 × □`+(c.lesson===3?"\n100 × □":""),1,v-5,...(c.lesson===3?[v]:[])),"notes",500,100);
    }
    case 164:return picture(numeric(`${a*100} + ${100*(10-a-n%2)} = □ ${price}`,1000-100*(n%2)),"basket");
    case 165:return show(numeric(`1000 − ${100*h} = □ ${price}`,1000-100*h),"notes",1000);
    case 166:return choice(`${a*100} + ${b*100} ≤ 900 ${price} ?`,a+b<=9?yes:no,yes,no);
  }
  throw Error("Unknown number lesson");
}
