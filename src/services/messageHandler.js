import instagramService, { describeError, quickReplies } from './instagramService.js';
import config from '../config/env.js';
import { esperarEscribiendo } from './escribiendo.js';
import { separarSaludo, intencion, GRACIAS, DESPEDIDA, OK, normalizar } from './conversacion.js';
import { planEnTexto, planPorCodigo, obtenerPlanes } from './planes.js';
import * as M from './menus.js';
import { responderConIA } from './ia.js';

/**
 * Lógica del chatbot de Instagram (v1.2): primero lo predefinido, la IA solo cuando hace falta.
 *
 *  1. Botones, respuestas rápidas, preguntas frecuentes y menú fijo → respuesta predefinida.
 *  2. Saludo, "gracias", "chao", "ok" → respuesta predefinida.
 *  3. Palabras clave (planes, precio, demo, asesor, medios de pago, "¿qué ofrecen?") → predefinida.
 *  4. Todo lo demás → IA (del CRM o local), con tope por hora y caché. Sin IA → menú.
 *
 * Funciona igual en los dos modos; el "transporte" decide por dónde sale:
 *  · direct  → API de Instagram con el token del bot
 *  · gateway → API del CRM (el CRM marca "Respondido por la IA" y respeta la pausa del bot)
 */

/** Transporte directo a la API de Instagram. */
export function directTransport(recipientId) {
  return {
    modo: 'direct',
    typing: async () => {
      await instagramService.senderAction(recipientId, 'mark_seen');
      await instagramService.senderAction(recipientId, 'typing_on');
    },
    send: (text) => instagramService.sendMessage(recipientId, text),
    sendRaw: (msg) => instagramService.sendRaw(recipientId, msg),
    replyComment: (commentId, text, isPrivate) => (isPrivate ? instagramService.privateReply(commentId, text) : instagramService.replyToComment(commentId, text)),
    handoff: async () => {},
  };
}

// --------------------------------------------------------------------------- sesiones
const sesiones = new Map(); // cliente → { saludado, historial, ultimoFueIA, pausaHasta, visto }
function sesion(userId) {
  let s = sesiones.get(userId);
  if (!s) {
    s = { saludado: false, historial: [], ultimoFueIA: false, pausaHasta: 0, visto: Date.now() };
    sesiones.set(userId, s);
  }
  s.visto = Date.now();
  return s;
}
// Limpieza cada 30 min de sesiones sin actividad por 12 h.
setInterval(() => {
  const limite = Date.now() - 12 * 3600 * 1000;
  for (const [k, s] of sesiones) if (s.visto < limite) sesiones.delete(k);
}, 30 * 60 * 1000).unref();

const anotar = (s, role, text) => {
  if (!text) return;
  s.historial.push({ role, text: String(text).slice(0, 1500) });
  if (s.historial.length > 20) s.historial = s.historial.slice(-20);
};

// Un mensaje a la vez por cliente: si escribe dos seguidos, no salen dos respuestas cruzadas.
const colas = new Map();
function enCola(userId, fn) {
  const previa = colas.get(userId) ?? Promise.resolve();
  const actual = previa.catch(() => {}).then(fn);
  colas.set(userId, actual);
  actual.finally(() => { if (colas.get(userId) === actual) colas.delete(userId); });
  return actual;
}

// Anti-duplicados por contenido: el mismo texto del mismo cliente en menos de 15 s (Meta a veces
// entrega un mensaje dos veces con distinto id, p. ej. si el webhook está suscrito en dos lugares).
const recientes = new Map();
function repetido(userId, clave) {
  const k = `${userId}|${clave}`;
  const ahora = Date.now();
  if (recientes.size > 2000) for (const [x, t] of recientes) if (ahora - t > 60000) recientes.delete(x);
  const t = recientes.get(k);
  recientes.set(k, ahora);
  return t != null && ahora - t < 15000;
}

class MessageHandler {
  /**
   * Evento del cliente.
   * @param userId   IGSID del cliente
   * @param text     texto escrito (o título del botón)
   * @param option   payload del botón / respuesta rápida / pregunta frecuente (si lo hay)
   * @param kind     text | interactive | image | audio | story_mention | …
   */
  async handleIncomingMessage(userId, text, { transport = directTransport(userId), kind = 'text', option = null, nombre = null, conversationId = null, inicio = Date.now() } = {}) {
    const clave = option ? `op:${option}` : `${kind}:${normalizar(text)}`;
    if (repetido(userId, clave)) {
      console.log(`[in] ${userId} repetido en <15 s, se ignora: ${clave.slice(0, 60)}`);
      return;
    }
    return enCola(userId, () => this.atender({ userId, text, transport, kind, option, nombre, conversationId, inicio }));
  }

  async atender({ userId, text, transport, kind, option, nombre, conversationId, inicio }) {
    const s = sesion(userId);
    console.log(`[in] ${userId} ${option ? `botón ${option}` : `${kind}: "${String(text ?? '').slice(0, 80)}"`}`);
    try {
      // Pidió asesor (modo direct): el bot no interrumpe a la persona que lo atiende.
      if (s.pausaHasta > Date.now() && !option) return;
      if (option) s.pausaHasta = 0;

      // Los tres puntos desde ya: si la respuesta es de la IA, se ven mientras piensa.
      transport.typing().catch(() => {});
      const salida = await this.decidir({ s, userId, text, kind, option, nombre, conversationId, transport });
      if (!salida?.mensajes?.length) return;

      const primero = M.textoDe(salida.mensajes[0]);
      await esperarEscribiendo(primero, { inicio, mostrar: transport.typing });
      for (const msg of salida.mensajes) {
        await transport.sendRaw(msg);
        anotar(s, 'model', M.textoDe(msg));
      }
      s.ultimoFueIA = salida.origen === 'ia';
      console.log(`[out] ${userId} ${salida.origen}${salida.detalle ? ` (${salida.detalle})` : ''} · ${salida.mensajes.length} mensaje(s)`);

      if (salida.asesor) {
        if (transport.modo === 'direct') s.pausaHasta = Date.now() + config.PAUSA_ASESOR_MIN * 60 * 1000;
        await transport.handoff('El cliente pidió hablar con un asesor').catch(() => {});
      }
    } catch (error) {
      if (error?.botPaused) return; // una persona atiende este chat en el CRM
      console.error(`[bot] No se pudo responder a ${userId}: ${describeError(error)}`);
    }
  }

  /** Decide qué responder. Devuelve { mensajes, origen: 'menu'|'ia'|'fijo', asesor? }. */
  async decidir({ s, userId, text, kind, option, nombre, conversationId }) {
    // 1. Botones, respuestas rápidas, preguntas frecuentes y menú fijo.
    if (option) {
      anotar(s, 'user', text || option);
      s.saludado = true;
      const r = await this.porOpcion(option, nombre);
      if (r) return r;
      if (!text) return { mensajes: M.menu(), origen: 'menu' };
      // Respuesta rápida desconocida con texto: se trata como texto.
    }

    // 2. Lo que no es texto (fotos, audios, historias…).
    if (!['text', 'interactive', 'story_reply'].includes(kind) || (kind === 'story_reply' && !text?.trim())) {
      return { mensajes: M.noTexto(kind), origen: 'fijo', detalle: kind };
    }
    const original = String(text ?? '').trim();
    if (!original) return null;
    anotar(s, 'user', original);

    // 3. Saludo: bienvenida la primera vez; después, "Hola de nuevo".
    const { saludo, resto } = separarSaludo(original);
    if (saludo && !resto) {
      const mensajes = s.saludado ? M.holaDeNuevo(nombre) : M.bienvenida(nombre);
      s.saludado = true;
      return { mensajes, origen: 'menu', detalle: 'saludo' };
    }
    const primeraVez = !s.saludado;
    s.saludado = true;
    const t = saludo ? resto : original;
    const n = normalizar(t);

    // 4. Gracias, despedidas, "ok".
    if (GRACIAS.test(n) || GRACIAS.test(t)) return { mensajes: M.gracias(), origen: 'fijo' };
    if (DESPEDIDA.test(n)) return { mensajes: M.despedida(), origen: 'fijo' };
    if (OK.test(n) && !s.ultimoFueIA) return { mensajes: M.algoMas(), origen: 'fijo' };

    // 5. Palabras clave.
    await obtenerPlanes();
    const plan = planEnTexto(t);
    const pregunta = /[¿?]/.test(t) || /^(que|cual|cuales|como|cuando|donde|por que|tiene|tienen|incluye|sirve|puedo|se puede)\b/.test(n);
    if (plan && /\b(quiero|comprar|contratar|adquirir|me interesa|lo tomo|activar)\b/.test(n) && !pregunta) return { mensajes: await M.quiero(plan), origen: 'menu', detalle: `quiero ${plan.code}` };
    if (plan && (n.split(' ').length <= 4 || /\b(incluye|trae|tiene|cuanto|precio|valor|vale|cuesta|detalle|info|informacion)\b/.test(n))) return { mensajes: await M.plan(plan), origen: 'menu', detalle: `plan ${plan.code}` };
    const clave = intencion(t);
    if (clave === 'menu') return { mensajes: M.menu(), origen: 'menu' };
    if (clave === 'planes') return { mensajes: await M.planes(), origen: 'menu', detalle: 'planes' };
    if (clave === 'demo') return { mensajes: M.demo(), origen: 'menu', detalle: 'demo' };
    if (clave === 'asesor') return { mensajes: M.asesor(), origen: 'menu', detalle: 'asesor', asesor: true };
    if (clave === 'pagos') return { mensajes: M.pagos(), origen: 'menu', detalle: 'pagos' };
    if (clave === 'que') return { mensajes: M.queHacemos(), origen: 'menu', detalle: 'que' };

    // 6. La IA (con la memoria de la conversación). Sin IA → menú.
    const r = await responderConIA({ userId, text: t, conversationId, historial: s.historial.slice(0, -1), sinContexto: s.historial.length <= 1 });
    if (r.text) {
      const intro = primeraVez && saludo ? `¡Hola! 🤗 ` : '';
      return { mensajes: [quickReplies(`${intro}${r.text}`, M.ATAJOS())], origen: 'ia', detalle: r.origen };
    }
    return { mensajes: primeraVez ? M.bienvenida(nombre) : M.sinIA(r.motivo), origen: 'menu', detalle: `sin IA: ${r.motivo}` };
  }

  async porOpcion(option, nombre) {
    const id = String(option);
    if (id.startsWith(M.OP.PLAN)) return { mensajes: await M.plan(id.slice(M.OP.PLAN.length)), origen: 'menu', detalle: id };
    if (id.startsWith(M.OP.QUIERO)) return { mensajes: await M.quiero(id.slice(M.OP.QUIERO.length)), origen: 'menu', detalle: id };
    switch (id) {
      case M.OP.MENU: return { mensajes: M.menu(), origen: 'menu' };
      case M.OP.QUE: return { mensajes: M.queHacemos(), origen: 'menu' };
      case M.OP.PLANES: return { mensajes: await M.planes(), origen: 'menu' };
      case M.OP.DEMO: return { mensajes: M.demo(), origen: 'menu' };
      case M.OP.PAGOS: return { mensajes: M.pagos(), origen: 'menu' };
      case M.OP.ASESOR: return { mensajes: M.asesor(), origen: 'menu', asesor: true };
      // Botones del bot de WhatsApp (si el CRM convierte uno) o ids viejos.
      case 'vt_planes': case 'option_1': case 'option_2': return { mensajes: await M.planes(), origen: 'menu' };
      case 'vt_asesor': return { mensajes: M.asesor(), origen: 'menu', asesor: true };
      case 'vt_pagos': return { mensajes: M.pagos(), origen: 'menu' };
      default: return null;
    }
  }

  /**
   * Comentario en una publicación: respuesta pública corta y DM privado (una vez por comentario).
   * El DM sale sin IA (COMMENT_DM_CON_IA=false, por defecto) para no gastar en cada comentario.
   */
  async handleComment({ commentId, userId, username, text, transport, conversationId = null }) {
    console.log(`[in] comentario ${commentId} de @${username ?? userId}: "${String(text).slice(0, 80)}"`);
    if (config.COMMENT_PUBLIC_REPLY) {
      try {
        await transport.replyComment(commentId, config.COMMENT_PUBLIC_REPLY.replace('{usuario}', username ?? ''), false);
      } catch (error) {
        console.error(`[bot] Respuesta pública al comentario ${commentId} falló: ${describeError(error)}`);
      }
    }
    if (!config.COMMENT_PRIVATE_REPLY) return;
    try {
      let dm = M.dmComentario(username);
      if (config.COMMENT_DM_CON_IA) {
        const prompt = `El cliente @${username ?? 'cliente'} comentó en una publicación de ${config.NEGOCIO_NOMBRE}: "${text}". Respóndele por mensaje directo, saluda por su usuario y responde su comentario en máximo 3 frases.`;
        const r = await responderConIA({ userId: userId ?? commentId, text: prompt, conversationId, historial: [] });
        if (r.text) dm = r.text;
      }
      await transport.replyComment(commentId, dm, true);
      console.log(`[out] comentario ${commentId}: público${config.COMMENT_PUBLIC_REPLY ? ' ✓' : ' —'} · DM ✓`);
    } catch (error) {
      console.error(`[bot] Respuesta privada al comentario ${commentId} falló: ${describeError(error)}`);
    }
  }
}

export const _sesiones = sesiones; // para pruebas
export default new MessageHandler();
