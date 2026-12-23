/**
 * Entender lo básico sin IA (v1.2): saludos, palabras clave y agradecimientos.
 * Todo lo que se resuelve aquí no gasta llamadas a Gemini.
 */

/** minúsculas, sin tildes, sin signos, espacios simples. */
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:()"'*_~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SALUDO = /^(hola+|holi+|ola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|hi|hello|que tal|saludos|alo|epa)\b/;

/** Separa "hola, quiero ver los planes" en { saludo: true, resto: 'quiero ver los planes' }. */
export function separarSaludo(texto) {
  const n = normalizar(texto);
  const m = SALUDO.exec(n);
  if (!m) return { saludo: false, resto: String(texto ?? '').trim() };
  // "hola de nuevo", "buenas tardes, ¿cómo están?", "hola equipo" → solo saludo.
  const palabras = n.slice(m[0].length).trim().split(' ').filter(Boolean);
  if (palabras.every((w) => RELLENO.has(w))) return { saludo: true, resto: '' };
  // El resto con sus tildes y mayúsculas (para la IA): se quita el saludo del texto original.
  const original = String(texto ?? '').trim()
    .replace(/^[\s¡!]*(hola+|holi+|ola|buenas( tardes| noches)?|buen(os)? d[ií]as?|hey|hi|hello|qu[eé] tal|saludos|al[oó]|epa)[\s,.!¡]*/i, '')
    .replace(/^(de nuevo|otra vez|nuevamente|equipo|a todos)[\s,.!]*/i, '')
    .replace(/^¿?\s*c[oó]mo (est[aá]n|est[aá]s?)\s*\??[\s,.!]*/i, '')
    .trim();
  return { saludo: true, resto: original || palabras.join(' ') };
}

const RELLENO = new Set(['a', 'de', 'nuevo', 'otra', 'vez', 'nuevamente', 'como', 'estan', 'esta', 'estas', 'que', 'tal', 'mas', 'por', 'aca', 'aqui', 'todos', 'equipo', 'amigo', 'amiga', 'valleytech', 'buen', 'buenos', 'buenas', 'dia', 'dias', 'tardes', 'noches', 'y', 'muy', 'bien', 'hola', 'saludos', 'senores', 'senor', 'senora', 'mi', 'gente']);

export const GRACIAS = /^(muchas |mil )?(gracias|grax|gracia|thank you|thanks|ty)( (muy amable|por todo|a ti|bendiciones|igualmente))?$|^[👍🙏👌😊🙂❤️🤗♥️💚\s]+$/u;
export const DESPEDIDA = /^(chao|chau|adios|bye|hasta luego|nos vemos|feliz (dia|tarde|noche))\b/;
export const OK = /^(ok|okay|oki|vale|listo|perfecto|dale|bueno|entendido|de acuerdo|genial|super|excelente)$/;

/**
 * Intención por palabras clave. Devuelve: planes | demo | asesor | pagos | que | menu | null.
 * Las preguntas más específicas ("¿el plan growth incluye Instagram?") van a la IA.
 */
export function intencion(texto) {
  const n = normalizar(texto);
  if (!n) return null;
  if (/^(menu|opciones|inicio|empezar|start|volver)$/.test(n)) return 'menu';
  if (/\b(asesor|asesora|humano|una persona|agente|hablar con (alguien|una persona|un asesor)|llamar(me)?|llamada|contactar(me|los)?|atencion personalizada)\b/.test(n)) return 'asesor';
  if (/\b(demo|demostracion|probar|prueba gratis|ver como funciona|ejemplo de (bot|chatbot))\b/.test(n)) return 'demo';
  if (/\b(medios? de pago|formas? de pago|como (pago|pagar|se paga)|nequi|daviplata|bancolombia|transferencia|pse|tarjeta de credito)\b/.test(n)) return 'pagos';
  if (/\b(plan|planes|precio|precios|costo|costos|cuanto (vale|valen|cuesta|cuestan|cobran|sale)|tarifa|tarifas|mensualidad|valor del)\b/.test(n)) return 'planes';
  if (/^(que|q) (me )?(puedes|pueden|ofreces|ofrecen|haces|hacen|vendes|venden)\b|\b(que es valleytech|a que se dedican|quienes son|sus servicios|que servicios)\b/.test(n)) return 'que';
  return null;
}

/** Pesos colombianos: 249900 → "$249.900". */
export const cop = (v) => `$${Math.round(Number(v) || 0).toLocaleString('es-CO')}`;
