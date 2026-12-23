/**
 * "Escribiendo…" con pausa según el largo de la respuesta (igual que los chatbots de WhatsApp):
 *   ≤50 caracteres → 2 s · 51–120 → 5 s · >120 → 8 s.
 * Se descuenta lo que ya tardó la IA. Instagram borra los 3 puntos a los 20 s o al llegar el mensaje.
 * Variables: ESCRIBIENDO=false lo apaga · ESCRIBIENDO_MS=2000,5000,8000 · ESCRIBIENDO_LIMITES=50,120.
 */
const ACTIVO = !/^(0|false|no)$/i.test(process.env.ESCRIBIENDO ?? 'true');
const lista = (v, def) => {
  const n = String(v ?? '').split(',').map((x) => Number(x.trim())).filter((x) => Number.isFinite(x) && x >= 0);
  return n.length === def.length ? n : def;
};
const [MS_CORTO, MS_MEDIO, MS_LARGO] = lista(process.env.ESCRIBIENDO_MS, [2000, 5000, 8000]);
const [LIM_CORTO, LIM_MEDIO] = lista(process.env.ESCRIBIENDO_LIMITES, [50, 120]);
const MAX_MS = 15000;

export function pausaPara(texto) {
  const n = [...String(texto ?? '')].length;
  if (n <= LIM_CORTO) return MS_CORTO;
  if (n <= LIM_MEDIO) return MS_MEDIO;
  return MS_LARGO;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Muestra "escribiendo…" (con `mostrar`) y espera lo que falte según el largo del texto.
 * `inicio`: cuándo llegó el mensaje del cliente (para descontar el tiempo de la IA).
 */
export async function esperarEscribiendo(texto, { inicio = Date.now(), mostrar = async () => {} } = {}) {
  if (!ACTIVO) return;
  await mostrar();
  const falta = Math.min(pausaPara(texto), MAX_MS) - (Date.now() - inicio);
  if (falta > 0) await sleep(falta);
}

export const escribiendoActivo = ACTIVO;
