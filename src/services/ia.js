import axios from 'axios';
import config from '../config/env.js';
import geminiService from './geminiService.js';
import { normalizar } from './conversacion.js';

/**
 * Respuestas con IA (v1.2), con control de gasto:
 *  · IA=crm    → la IA del chatbot en el CRM (instrucciones + preguntas frecuentes + documentos
 *                que cargas en CRM → Chatbots → IA y conocimiento). Una sola base para WhatsApp
 *                e Instagram si usas CRM_AI_API_KEY del bot de WhatsApp.
 *  · IA=gemini → Gemini local de este bot.
 *  · IA=off    → nunca (solo menús).
 *  · Tope por cliente y por hora (IA_MAX_POR_HORA) y caché de 24 h para preguntas repetidas
 *    sin contexto ("¿trabajan con restaurantes?"): la misma respuesta sin volver a pagar.
 * Devuelve { text, origen } o { text: null, motivo } si no hay IA disponible.
 */
const usos = new Map();   // cliente → [timestamps]
const cache = new Map();  // pregunta normalizada → { text, at }
const CACHE_MS = 24 * 60 * 60 * 1000;

function crm() {
  return axios.create({ baseURL: config.CRM_BASE_URL, timeout: 45000, headers: { 'X-Bot-Key': config.CRM_AI_API_KEY || config.CRM_API_KEY, 'Content-Type': 'application/json' } });
}

/** Instagram no muestra negritas: fuera asteriscos y Markdown. */
export function textoPlano(t) {
  return String(t ?? '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|[\s(¡¿])\*([^*\n]+?)\*(?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function dentroDelTope(userId) {
  const hora = Date.now() - 3600 * 1000;
  const lista = (usos.get(userId) ?? []).filter((t) => t > hora);
  usos.set(userId, lista);
  return lista.length < config.IA_MAX_POR_HORA;
}

async function conCrm({ text, conversationId, historial }) {
  const body = { text, format: 'plain', historyLimit: config.IA_HISTORIAL };
  if (conversationId) body.conversationId = conversationId;
  else body.history = historial.slice(-config.IA_HISTORIAL);
  const { data } = await crm().post('/api/v1/bot/ai/reply', body);
  return data?.text ?? null;
}

/**
 * @param historial [{ role: 'user'|'model', text }] de la conversación (modo direct)
 * @param conPregunta true si no hay contexto previo (se puede usar la caché)
 */
export async function responderConIA({ userId, text, conversationId = null, historial = [], sinContexto = false }) {
  if (config.IA === 'off') return { text: null, motivo: 'off' };
  if (!dentroDelTope(userId)) return { text: null, motivo: 'tope' };

  const clave = normalizar(text);
  const cacheable = sinContexto && clave.length >= 8;
  const enCache = cacheable ? cache.get(clave) : null;
  if (enCache && Date.now() - enCache.at < CACHE_MS) return { text: enCache.text, origen: 'cache' };

  let respuesta = null;
  let origen = config.IA;
  try {
    if (config.IA === 'crm') {
      try {
        respuesta = await conCrm({ text, conversationId, historial });
      } catch (error) {
        const status = error?.response?.status;
        const msg = error?.response?.data?.error?.message ?? error.message;
        console.warn(`[ia] La IA del CRM no respondió (${status ?? 'red'}): ${msg}`);
        if (!(config.IA_RESPALDO_LOCAL && config.GEMINI_API_KEY)) return { text: null, motivo: status === 409 ? 'crm_sin_ia' : 'error' };
        origen = 'gemini';
        respuesta = await geminiService(text, userId);
      }
    } else {
      respuesta = await geminiService(text, userId);
    }
  } catch (error) {
    console.error('[ia] Error:', error?.message ?? error);
    return { text: null, motivo: 'error' };
  }
  if (!respuesta) return { text: null, motivo: 'vacia' };

  usos.get(userId).push(Date.now());
  const limpio = textoPlano(respuesta);
  if (cacheable) {
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    cache.set(clave, { text: limpio, at: Date.now() });
  }
  return { text: limpio, origen };
}
