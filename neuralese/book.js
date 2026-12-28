/* Shared by every chapter: small helpers, saved answers, copy button, true-or-false questions. */
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), num = n => n.toLocaleString('en-US');
const bar = (name, w, val, cls = '') => `<div class="bar ${cls}"><span>${esc(name)}</span><i style="width:${Math.max(1, w * 100)}%"></i><span>${esc(val)}</span></div>`;
const presets = (el, list, fn) => { el.innerHTML = list.map((t, i) => `<button data-i="${i}">${esc(t)}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (b) fn(list[b.dataset.i], +b.dataset.i); }; };
/* list: [statement, 1 or 0, why] */
function trueFalse(list) {
  $('tf').innerHTML = list.map(([s], i) => `<p style="margin:14px 0 0">${esc(s)}</p><div class="row" style="margin-top:6px"><button data-q="${i}" data-a="1">True</button><button data-q="${i}" data-a="0">False</button><span id="tf-${i}" role="status" style="align-self:center"></span></div>`).join('');
  $('tf').onclick = e => { const b = e.target.closest('button'); if (!b) return; const [, a, why] = list[b.dataset.q], y = +b.dataset.a === a, o = $('tf-' + b.dataset.q); o.className = y ? 'ok' : 'no'; o.textContent = (y ? 'Right. ' : 'Look again. ') + (y ? why : ''); };
  $('tf-key').innerHTML = list.map(([s, a, w]) => `${a ? 'True' : 'False'}: ${esc(s)} ${esc(w)}`).join('<br>');
}
/* rules: {id: [check(value), right, notYet]}; the input is a-id, the message s-id */
function checkNumbers(rules) {
  document.querySelectorAll('[data-check]').forEach(b => b.onclick = () => { const k = b.dataset.check, v = $('a-' + k).value, s = $('s-' + k), R = rules[k], y = v !== '' && R[0](+v); s.textContent = v === '' ? 'Type your answer first.' : y ? R[1] : R[2]; s.className = v === '' ? '' : y ? 'ok' : 'no'; });
}
/* ask: {fieldId: label}. Text boxes are kept in this browser under key; everything can be copied. */
function keepAnswers(key, title, ask) {
  const boxes = Object.keys(ask).filter(k => $(k).tagName === 'TEXTAREA'); let can = true;
  try { boxes.forEach(k => { $(k).value = localStorage.getItem(key + k.slice(2)) || ''; }); } catch { can = false; $('save-say').textContent = "This browser won't save what you type, so copy your answers before you close the page."; }
  boxes.forEach(k => $(k).oninput = () => { if (can) try { localStorage.setItem(key + k.slice(2), $(k).value); } catch { can = false; } });
  if (self === top) { $('print').hidden = false; $('print').onclick = () => print(); }
  $('copy').onclick = async () => {
    const t = title + '\n\n' + Object.entries(ask).map(([k, q]) => q + ':\n' + ($(k).value.trim() || '(blank)')).join('\n\n');
    try { await navigator.clipboard.writeText(t); $('copy-say').textContent = 'Copied. Paste it anywhere you like.'; } catch { $('copy-say').textContent = 'This browser blocked the copy. Select your answers and copy them by hand.'; }
  };
}
/* Links between chapters. Inside the front page's reader, ask it to turn the page; anywhere else they're ordinary links. */
document.addEventListener('click', e => { const a = e.target.closest('a[data-ch]'); if (a && window.name === 'nz-reader') { e.preventDefault(); parent.postMessage({ chapter: +a.dataset.ch }, '*'); } });
