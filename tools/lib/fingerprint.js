// Runs inside the test page. Turns the whole simulation state into one
// canonical text and hashes it, so two runs can be compared exactly.
//
// What goes in: S (the state object), the map globals outside S, the
// settings P, and the number of random draws so far. Every reachable
// object, array, Map, Set and typed array is written out with object keys
// sorted, so the text does not depend on the order in which properties
// were added. An object met a second time is written as a back-reference
// (#n, its order of first appearance), which also handles cycles such as
// a kitten pointing to its mother. Numbers are written with String(),
// which round-trips every double exactly. Functions are skipped.
//
// Left out on purpose, because they hold wall-clock times that differ on
// every run and never feed back into the simulation:
//   astarMs  S.astarMs, time spent routing (a diagnostic);
//   vocT     a cat's last speech-bubble time (drawing only; set only when
//            the page is drawing, never during batch runs).
// Anything else that differs is a behavior difference.
(function installFingerprint() {
  const skipKeys = new Set(['astarMs', 'vocT']);

  function canonicalText(root) {
    const seen = new Map();
    const out = [];
    const write = (value) => {
      if (value === null || value === undefined) { out.push(String(value)); return; }
      const type = typeof value;
      if (type === 'number') { out.push(Object.is(value, -0) ? '-0' : String(value)); return; }
      if (type === 'string') { out.push(JSON.stringify(value)); return; }
      if (type === 'boolean' || type === 'bigint') { out.push(String(value)); return; }
      if (type === 'function' || type === 'symbol') { out.push('f'); return; }
      if (seen.has(value)) { out.push('#' + seen.get(value)); return; }
      seen.set(value, seen.size);
      if (ArrayBuffer.isView(value)) {
        out.push(value.constructor.name + '[');
        for (let i = 0; i < value.length; i++) { if (i) out.push(','); out.push(String(value[i])); }
        out.push(']');
        return;
      }
      if (Array.isArray(value)) {
        out.push('[');
        for (let i = 0; i < value.length; i++) { if (i) out.push(','); write(value[i]); }
        out.push(']');
        return;
      }
      if (value instanceof Map) {
        out.push('Map{');
        for (const [k, v] of value) { write(k); out.push('=>'); write(v); out.push(';'); }
        out.push('}');
        return;
      }
      if (value instanceof Set) {
        out.push('Set{');
        for (const v of value) { write(v); out.push(';'); }
        out.push('}');
        return;
      }
      out.push('{');
      for (const key of Object.keys(value).sort()) {
        if (skipKeys.has(key)) continue;
        out.push(JSON.stringify(key), ':');
        write(value[key]);
        out.push(',');
      }
      out.push('}');
    };
    write(root);
    return out.join('');
  }

  async function sha256(text) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const stateText = () => {
    const colony = window.__colony;
    return canonicalText({ S: colony.S, map: colony.map, P: colony.P, draws: colony.randomDraws() });
  };
  window.__fingerprint = async function fingerprint() {
    const text = stateText();
    return { hash: await sha256(text), bytes: text.length };
  };
  // The full text, for finding where two states differ.
  window.__stateText = stateText;
})();
