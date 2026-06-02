(function () {
  'use strict';

  const currentEl = document.getElementById('current');
  const historyEl = document.getElementById('history');
  const keysEl = document.getElementById('keys');

  // State
  let current = '0';
  let previous = null;        // string number from before operator
  let operator = null;        // one of '+', '-', '*', '/'
  let justEvaluated = false;  // true right after pressing =
  let overwrite = true;       // next digit press should replace the display

  const MAX_DIGITS = 14;
  const OPS = { '+': '+', '-': '−', '*': '×', '/': '÷' };

  function formatNumber(n) {
    if (n === '' || n === null || n === undefined) return '0';
    if (n === 'Error') return 'Error';

    // Preserve trailing dot while typing
    if (n.endsWith('.')) return n;

    // Very large/small numbers → use exponential
    const num = Number(n);
    if (!isFinite(num)) return 'Error';
    if (Math.abs(num) >= 1e12 || (Math.abs(num) > 0 && Math.abs(num) < 1e-6)) {
      return num.toExponential(6).replace(/\.?0+e/, 'e');
    }

    // Limit precision to MAX_DIGITS total digits
    const [intPart, decPart] = n.split('.');
    const available = MAX_DIGITS - intPart.replace('-', '').length;
    if (decPart !== undefined) {
      if (available <= 0) {
        return Number(n).toFixed(0);
      }
      if (decPart.length > available) {
        return Number(n).toFixed(available);
      }
    } else if (intPart.replace('-', '').length > MAX_DIGITS) {
      return Number(n).toExponential(6).replace(/\.?0+e/, 'e');
    }
    return n;
  }

  function updateDisplay() {
    currentEl.textContent = formatNumber(current);
    if (previous !== null && operator) {
      historyEl.textContent = `${formatNumber(previous)} ${OPS[operator]}`;
    } else {
      historyEl.innerHTML = '&nbsp;';
    }
    updateActiveOperator();
  }

  function updateActiveOperator() {
    document.querySelectorAll('button.op').forEach(b => {
      b.classList.toggle('active', b.dataset.op === operator && previous !== null);
    });
  }

  function inputDigit(d) {
    if (justEvaluated) {
      current = d;
      previous = null;
      operator = null;
      justEvaluated = false;
      overwrite = false;
      return updateDisplay();
    }

    if (overwrite) {
      current = d;
      overwrite = false;
      return updateDisplay();
    }

    if (current.replace('-', '').replace('.', '').length >= MAX_DIGITS) return;

    current = current === '0' ? d : current + d;
    updateDisplay();
  }

  function inputDecimal() {
    if (justEvaluated) {
      current = '0.';
      previous = null;
      operator = null;
      justEvaluated = false;
      overwrite = false;
      return updateDisplay();
    }

    if (overwrite) {
      current = '0.';
      overwrite = false;
      return updateDisplay();
    }

    if (!current.includes('.')) {
      current += '.';
      updateDisplay();
    }
  }

  function setOperator(op) {
    // If we already have a pending operation and the user just typed a new number,
    // evaluate it first (left-to-right chaining).
    if (operator && !overwrite && previous !== null) {
      const result = compute(previous, current, operator);
      if (result === 'Error') {
        current = 'Error';
        previous = null;
        operator = null;
        overwrite = true;
        return updateDisplay();
      }
      current = String(result);
      previous = current;
    } else {
      previous = current;
    }

    operator = op;
    overwrite = true;
    justEvaluated = false;
    updateDisplay();
  }

  function compute(a, b, op) {
    const x = Number(a);
    const y = Number(b);
    if (!isFinite(x) || !isFinite(y)) return 'Error';

    let r;
    switch (op) {
      case '+': r = x + y; break;
      case '-': r = x - y; break;
      case '*': r = x * y; break;
      case '/':
        if (y === 0) return 'Error';
        r = x / y;
        break;
      default: return 'Error';
    }
    if (!isFinite(r)) return 'Error';

    // Round to avoid floating point dust like 0.1 + 0.2
    return Math.round(r * 1e12) / 1e12;
  }

  function equals() {
    if (operator === null || previous === null) return;
    const result = compute(previous, current, operator);
    historyEl.textContent = `${formatNumber(previous)} ${OPS[operator]} ${formatNumber(current)} =`;
    current = result === 'Error' ? 'Error' : String(result);
    previous = null;
    operator = null;
    overwrite = true;
    justEvaluated = true;
    updateDisplay();
  }

  function clearAll() {
    current = '0';
    previous = null;
    operator = null;
    overwrite = true;
    justEvaluated = false;
    historyEl.innerHTML = '&nbsp;';
    updateDisplay();
  }

  function toggleSign() {
    if (current === '0' || current === 'Error') return;
    current = current.startsWith('-') ? current.slice(1) : '-' + current;
    updateDisplay();
  }

  function percent() {
    if (current === 'Error') return;
    const n = Number(current);
    if (!isFinite(n)) return;
    let result;
    if (previous !== null && operator) {
      // Standard calculator behavior: x % y → x * (y / 100)
      const p = Number(previous);
      result = p * (n / 100);
    } else {
      result = n / 100;
    }
    current = String(Math.round(result * 1e12) / 1e12);
    overwrite = true;
    updateDisplay();
  }

  function backspace() {
    if (justEvaluated || overwrite || current === 'Error') return;
    if (current.length <= 1 || (current.length === 2 && current.startsWith('-'))) {
      current = '0';
      overwrite = true;
    } else {
      current = current.slice(0, -1);
    }
    updateDisplay();
  }

  // Click handling
  keysEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.dataset.num !== undefined) {
      inputDigit(btn.dataset.num);
    } else if (btn.dataset.op !== undefined) {
      setOperator(btn.dataset.op);
    } else {
      switch (btn.dataset.action) {
        case 'clear':    clearAll(); break;
        case 'sign':     toggleSign(); break;
        case 'percent':  percent(); break;
        case 'decimal':  inputDecimal(); break;
        case 'equals':   equals(); break;
      }
    }
  });

  // Keyboard handling
  const keyMap = {
    '+': { op: '+' },
    '-': { op: '-' },
    '*': { op: '*' },
    '/': { op: '/' },
    'Enter':    { action: 'equals' },
    '=':        { action: 'equals' },
    'Backspace':{ action: 'backspace' },
    'Escape':   { action: 'clear' },
    'Delete':   { action: 'clear' },
    '.':        { action: 'decimal' },
    '%':        { action: 'percent' },
  };

  document.addEventListener('keydown', (e) => {
    const k = e.key;
    if (/^[0-9]$/.test(k)) {
      e.preventDefault();
      inputDigit(k);
      return;
    }
    const mapping = keyMap[k];
    if (!mapping) return;
    e.preventDefault();

    if (mapping.op) {
      setOperator(mapping.op);
    } else if (mapping.action === 'equals') {
      equals();
    } else if (mapping.action === 'backspace') {
      backspace();
    } else if (mapping.action === 'clear') {
      clearAll();
    } else if (mapping.action === 'decimal') {
      inputDecimal();
    } else if (mapping.action === 'percent') {
      percent();
    }
  });

  updateDisplay();
})();
