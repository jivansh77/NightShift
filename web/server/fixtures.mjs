const style = `*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;background:#ede9ff;color:#262139;font:16px/1.6 Arial,sans-serif}main{width:min(90%,420px);background:white;padding:32px;border-radius:20px;box-shadow:0 14px 36px #2e195615}h1{margin:0;font-size:34px;letter-spacing:-1px}input,button{border:1px solid #cac4da;padding:12px;font:inherit;border-radius:9px}button{border:0;background:#6037d6;color:white;font-weight:bold;cursor:pointer}form{display:flex;gap:8px}input{min-width:0;flex:1}ul{padding:0;list-style:none}li{border-bottom:1px solid #d5d1e1;padding:6px 0}small{letter-spacing:2px;font-size:12px;color:#7653e2;font-weight:bold}section{margin:12px 0;background:linear-gradient(165deg,#37236f,#cd76b2 65%,#f8ad5a);padding:25px 16px;border-radius:10px;color:white;font-weight:bold;font-size:23px}p{margin:8px 0 16px}`;
const list = `<small>PERSONAL WORKSPACE</small><h1>Field Notes</h1>
<p>Save an idea for tomorrow.</p>
<form><input aria-label="Task" placeholder="New task"><button>Add</button></form><ul></ul>
<script>
const notes=JSON.parse(localStorage.getItem('notes')||'[]');
const input=document.querySelector('input');
function display(){
 document.querySelector('ul').replaceChildren(...notes.map(note=>{
  const item=document.createElement('li'); item.textContent=note;return item;
 }));
}
document.querySelector('form').onsubmit=event=>{
 event.preventDefault();notes.push(input.value);
 localStorage.setItem('notes',JSON.stringify(notes));input.value='';display();
};
display();
</script>`;
const duplicate = `<small>ROOFTOP SCREENINGS</small><h1>Luna Cinema</h1>
<section>Midnight in June</section><p>One ticket · 9 PM · $18</p>
<button style="width:100%">Book</button><p id="status"></p>
<script>
const orders=JSON.parse(localStorage.getItem('orders')||'[]');
function receipt(){
 if(orders.length)document.getElementById('status').textContent='Confirmed · '+orders.length+' saved · $'+orders.length*18;
}
document.querySelector('button').onclick=()=>{
 orders.push({id:Date.now()});
 localStorage.setItem('orders',JSON.stringify(orders));receipt();
};
receipt();
</script>`;
export function demoHtml(kind) {
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    style +
    '</style><main>' +
    (kind === 'list' ? list : duplicate) +
    '</main></html>'
  );
}
