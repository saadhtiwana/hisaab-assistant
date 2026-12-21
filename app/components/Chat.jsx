'use client';

import { useEffect, useRef, useState } from 'react';
import { Logo, Mark, Sky } from './Brand';

const EXAMPLES = [
  { label: 'Record a sale', text: 'Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai' },
  { label: 'Buy on credit', text: 'Hameed traders se 50 kilo cheeni 170 rupay kilo udhaar li' },
  { label: 'Sell on credit', text: 'Ahmed ko 2 kilo daal udhaar di 300 rupay kilo' },
  { label: 'Payment received', text: 'Ahmed ne 300 rupay diye' },
  { label: 'Expense', text: 'bijli ka bill 3500 rupay diya' },
  { label: 'Check stock', text: 'cheeni kitni bachi hai?' },
  { label: "Today's report", text: 'aaj ka hisaab batao' },
  { label: 'Who owes me', text: 'kis kis ka udhaar hai' },
  { label: 'Undo last entry', text: 'pichli entry galat thi, cancel karo' },
  { label: 'Urdu', text: 'آج پانچ کلو آٹا نوے روپے کلو بیچا' },
  { label: 'Hindi', text: 'आज दो दर्जन अंडे 600 रुपये के बेचे' },
];

const LANGS = [
  ['ur-PK', 'Urdu'],
  ['hi-IN', 'Hindi'],
  ['pa-IN', 'Punjabi'],
  ['en-IN', 'Roman Urdu'],
];

const WELCOME = "Assalam o Alaikum! Bol kar ya likh kar apna hisaab bhejein.\nJaise: *10 kilo cheeni 180 rupay kilo bechi*";

const rs = n => 'Rs ' + Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 });
const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const isRtl = s => /[\u0600-\u06FF]/.test(s || '');
// *bold* and line breaks, built as React elements so any HTML in a message stays plain text
function Formatted({ text }) {
  return (text || '').split('\n').map((line, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {line.split(/\*(.+?)\*/g).map((part, j) => (j % 2 ? <b key={j}>{part}</b> : part))}
    </span>
  ));
}

function newShopNumber() {
  return '92300' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
}

export default function Chat() {
  const [shop, setShop] = useState('');
  const [messages, setMessages] = useState([{ id: 0, who: 'bot', text: WELCOME, time: '' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [books, setBooks] = useState(null);
  const [lastParse, setLastParse] = useState(null);
  const [lang, setLang] = useState('ur-PK');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [recording, setRecording] = useState(false);
  const [panel, setPanel] = useState(null); // 'books' drawer
  const [isAdmin, setIsAdmin] = useState(false);
  const caps = useRef({ serverSpeech: false });
  const logRef = useRef(null);
  const voice = useRef({});
  const nextId = useRef(1);

  useEffect(() => {
    let saved = localStorage.getItem('hisaab-shop');
    if (!saved) { saved = newShopNumber(); localStorage.setItem('hisaab-shop', saved); }
    setShop(saved);
    setIsAdmin(new URLSearchParams(location.search).has('admin'));
    fetch('/api/config').then(r => r.json()).then(c => { caps.current = c; }).catch(() => {});
  }, []);

  useEffect(() => { if (shop) refresh(shop); }, [shop]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  function add(who, text, extra = {}) {
    const id = nextId.current++;
    setMessages(m => [...m, { id, who, text, time: now(), ...extra }]);
    return id;
  }

  async function refresh(number = shop) {
    try {
      const res = await fetch('/api/state?from=' + encodeURIComponent(number));
      if (res.ok) setBooks(await res.json());
    } catch { /* side panel only */ }
  }

  function speak(out) {
    if (out.audioBase64) { new Audio('data:audio/ogg;base64,' + out.audioBase64).play().catch(() => {}); return; }
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(out.speech || out.reply);
    u.lang = out.language === 'urdu' ? 'ur-PK' : out.language === 'hindi' ? 'hi-IN' : 'en-IN';
    const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v;
    u.rate = 0.95;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  async function send(payload, shownId) {
    setBusy(true);
    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: shop, ...payload }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || res.status);
      if (shownId && out.transcript) setMessages(m => m.map(x => (x.id === shownId ? { ...x, text: out.transcript } : x)));
      add('bot', out.reply, { out });
      if (autoSpeak) speak(out);
      setLastParse({ intent: out.intent, parser: out.parser, language: out.language, parsed: out.parsed });
    } catch (e) {
      add('bot', 'Server error: ' + e.message);
    } finally {
      setBusy(false);
      refresh();
    }
  }

  function submit(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText('');
    add('me', t);
    send({ text: t });
  }

  function tryExample(t) {
    setPanel(null);
    add('me', t);
    send({ text: t });
  }

  // ---- voice: server speech-to-text when configured, otherwise the browser's own recogniser
  async function startVoice() {
    if (recording) return;
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    setRecording(true);
    if (caps.current.serverSpeech && navigator.mediaDevices) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '',
      });
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const b64 = btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
        const id = add('me', '', { voice: true });
        send({ audioBase64: b64, mime: blob.type }, id);
      };
      recorder.start();
      voice.current = { recorder };
    } else if (Rec) {
      const r = new Rec();
      r.lang = lang;
      r.interimResults = false;
      r.onresult = e => {
        const t = Array.from(e.results).map(x => x[0].transcript).join(' ').trim();
        if (t) { add('me', t, { voice: true }); send({ text: t }); }
      };
      r.onerror = e => add('bot', 'Mic error: ' + e.error);
      r.start();
      voice.current = { recognition: r };
    } else {
      setRecording(false);
      add('bot', 'This browser has no speech recognition. Use Chrome or Edge, or type the message.');
    }
  }

  function stopVoice() {
    if (!recording) return;
    setRecording(false);
    const { recorder, recognition } = voice.current;
    if (recorder && recorder.state === 'recording') recorder.stop();
    if (recognition) recognition.stop();
  }

  async function resetAll() {
    if (!confirm('Delete the books of every shop on this server?')) return;
    const res = await fetch('/api/admin/reset', {
      method: 'POST',
      headers: { 'x-admin-token': process.env.NEXT_PUBLIC_ADMIN_TOKEN },
    });
    add('bot', res.ok ? 'All books cleared.' : 'Reset failed.');
    refresh();
  }

  function newChat() {
    setMessages([{ id: 0, who: 'bot', text: WELCOME, time: '' }]);
    setLastParse(null);
    setPanel(null);
  }

  const started = messages.length > 1;
  const featured = EXAMPLES.slice(0, 4);

  const composer = (
    <form className="ask" onSubmit={submit}>
      <textarea
        rows={started ? 1 : 2}
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) submit(e); }}
        placeholder={started ? 'Message Hisaab…' : 'Aaj 10 kilo cheeni 180 rupay kilo bechi…'}
        aria-label="Message"
      />
      <div className="ask-row">
        <select value={lang} onChange={e => setLang(e.target.value)} aria-label="Speech language">
          {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="toggle">
          <input type="checkbox" checked={autoSpeak} onChange={e => setAutoSpeak(e.target.checked)} />
          <span>Read replies aloud</span>
        </label>
        <span className="grow" />
        <button
          type="button"
          className={'mic' + (recording ? ' rec' : '')}
          aria-label="Hold to talk"
          title="Hold to talk"
          onPointerDown={e => { e.preventDefault(); startVoice().catch(err => { setRecording(false); add('bot', 'Mic error: ' + err.message); }); }}
          onPointerUp={stopVoice}
          onPointerLeave={stopVoice}
          onPointerCancel={stopVoice}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0M12 18v3" /></svg>
        </button>
        <button type="submit" className="send" disabled={!text.trim() || busy} aria-label="Send">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
        </button>
      </div>
    </form>
  );

  return (
    <div className={'app' + (started ? ' started' : '')}>
      <Sky />

      <header className="nav">
        <button className="brand-btn" onClick={newChat} aria-label="New chat">
          <Logo />
        </button>
        <span className="grow" />
        <label className="glass shop">
          <span>Shop</span>
          <input
            value={shop}
            onChange={e => { setShop(e.target.value); localStorage.setItem('hisaab-shop', e.target.value); }}
            inputMode="numeric"
            aria-label="Shop number"
          />
        </label>
        <button className="glass" onClick={() => setPanel('books')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11" /></svg>
          <span>Books</span>
        </button>
      </header>

      {!started ? (
        <main className="hero">
          <span className="eyebrow">Voice bookkeeping for small shops</span>
          <h1>Bol do.<br /><em>Hisaab likh gaya.</em></h1>
          <p className="lede">
            Say what you sold, bought or lent, in Urdu, Hindi, Punjabi or Roman Urdu.
            Hisaab records it, updates your stock and tells you who owes what.
          </p>
          {composer}
          <p className="hint">Test chat. It runs the same pipeline as the WhatsApp number.</p>

          <section className="tiles" aria-label="Try saying">
            {featured.map((ex, i) => (
              <button key={ex.text} className={'tile t' + i} onClick={() => tryExample(ex.text)} disabled={busy}>
                <span className="tile-label">{ex.label}</span>
                <span className="tile-quote">“{ex.text}”</span>
              </button>
            ))}
          </section>
          <div className="chips">
            {EXAMPLES.slice(4).map(ex => (
              <button key={ex.text} onClick={() => tryExample(ex.text)} disabled={busy} dir={isRtl(ex.text) ? 'rtl' : undefined}>
                {ex.label}
              </button>
            ))}
          </div>
        </main>
      ) : (
        <main className="sheet">
          <div className="log" ref={logRef} role="log" aria-live="polite">
            <div className="log-inner">
              {messages.map(m => (
                <div key={m.id} className={'msg ' + m.who} dir={isRtl(m.text) ? 'rtl' : undefined}>
                  {m.who === 'bot' && <span className="avatar"><Mark size={13} accent="#0088FF" /></span>}
                  <div className="body">
                    {m.voice && <span className="voice-tag">Voice note</span>}
                    <div className="text"><Formatted text={m.text} /></div>
                    {m.time && (
                      <div className="meta">
                        {m.out && (
                          <button className="listen" onClick={() => speak(m.out)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                            Listen
                          </button>
                        )}
                        <span>{m.time}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {busy && (
                <div className="msg bot">
                  <span className="avatar"><Mark size={13} accent="#0088FF" /></span>
                  <div className="body"><div className="dots"><i /><i /><i /></div></div>
                </div>
              )}
            </div>
          </div>
          <div className="dock">
            <div className="chips row">
              {EXAMPLES.map(ex => (
                <button key={ex.text} onClick={() => tryExample(ex.text)} disabled={busy} title={ex.text}>{ex.label}</button>
              ))}
            </div>
            {composer}
          </div>
        </main>
      )}

      <aside className={'books' + (panel === 'books' ? ' open' : '')} aria-label="Books" aria-hidden={panel !== 'books'}>
        <div className="books-head">
          <h2>Books</h2>
          <button className="icon-btn" onClick={() => setPanel(null)} aria-label="Close books">
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <p className="caption">For testing. The shopkeeper never sees this screen.</p>
        {books ? <Books books={books} lastParse={lastParse} /> : <p className="caption">Loading…</p>}
        {isAdmin && (
          <button className="btn-outline danger" onClick={resetAll}>Reset all books</button>
        )}
      </aside>
      {panel && <div className="scrim" onClick={() => setPanel(null)} />}
    </div>
  );
}
function Books({ books, lastParse }) {
  const owed = rows => rows.filter(r => r.balance > 0);
  return (
    <>
      <div className="stats">
        <Stat label="Sales today" value={rs(books.today.sales)} />
        <Stat label="Expenses today" value={rs(books.today.expenses)} />
        <Stat label="Profit (approx.)" value={rs(books.today.netProfit)} />
        <Stat label="Cash in hand" value={rs(books.cash)} />
      </div>

      <h3>Stock</h3>
      {books.products.length ? (
        <table>
          <thead><tr><th>Item</th><th>Stock</th><th>Avg cost</th></tr></thead>
          <tbody>
            {books.products.map(p => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td className={p.stock_qty <= p.low_stock_at ? 'low' : ''}>{+p.stock_qty} {p.unit}</td>
                <td>{rs(p.avg_cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="caption">No items yet.</p>}

      <div className="two">
        <div>
          <h3>Customers owe</h3>
          <ul className="plain">
            {owed(books.receivables).map(r => <li key={r.name}><span>{r.name}</span><b>{rs(r.balance)}</b></li>)}
            {!owed(books.receivables).length && <li className="caption">None</li>}
          </ul>
        </div>
        <div>
          <h3>We owe</h3>
          <ul className="plain">
            {owed(books.payables).map(r => <li key={r.name}><span>{r.name}</span><b>{rs(r.balance)}</b></li>)}
            {!owed(books.payables).length && <li className="caption">None</li>}
          </ul>
        </div>
      </div>

      <h3>Latest entries</h3>
      {books.recent.length ? (
        <table>
          <tbody>
            {books.recent.map(t => (
              <tr key={t.id} className={t.voided_at ? 'void' : ''}>
                <td>{t.kind.replace('_', ' ')}{t.payment_mode === 'credit' ? ' (credit)' : ''}</td>
                <td>{[t.product ? `${+t.quantity} ${t.unit} ${t.product}` : t.category, t.party].filter(Boolean).join(' · ')}</td>
                <td>{rs(t.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="caption">No entries yet.</p>}

      {lastParse && (
        <>
          <h3>Last parse</h3>
          <pre>{JSON.stringify(lastParse, null, 2)}</pre>
        </>
      )}
    </>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
