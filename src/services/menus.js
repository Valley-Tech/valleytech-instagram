import config from '../config/env.js';
import { buttonTemplate, genericTemplate, quickReplies } from './instagramService.js';
import { obtenerPlanes, planPorCodigo } from './planes.js';
import { cop } from './conversacion.js';

/**
 * Mensajes predefinidos del bot de Instagram (v1.2), como el menú de WhatsApp,
 * pero con lo que Instagram permite:
 *  · plantilla de botones (hasta 3 botones: postback o enlace) → el menú
 *  · carrusel (plantilla genérica, hasta 10 tarjetas) → los planes
 *  · respuestas rápidas (hasta 13, de 20 caracteres) → atajos después de un texto
 * Cada función devuelve la lista de mensajes de Instagram que hay que enviar, en orden.
 * Cero llamadas a la IA.
 */

export const OP = {
  MENU: 'VT_MENU', QUE: 'VT_QUE', PLANES: 'VT_PLANES', DEMO: 'VT_DEMO', ASESOR: 'VT_ASESOR', PAGOS: 'VT_PAGOS',
  PLAN: 'PLAN:', QUIERO: 'QUIERO:',
};

const wa = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
const BOTONES_MENU = () => [
  { title: 'Planes y precios 💼', payload: OP.PLANES },
  { title: 'Ver una demo 🤖', payload: OP.DEMO },
  { title: 'Hablar con asesor 👤', payload: OP.ASESOR },
];
export const ATAJOS = () => [
  { title: 'Planes y precios', payload: OP.PLANES },
  { title: 'Ver una demo', payload: OP.DEMO },
  { title: 'Hablar con asesor', payload: OP.ASESOR },
];
const primerNombre = (n) => String(n ?? '').trim().split(/\s+/)[0] ?? '';

export function bienvenida(nombre) {
  const n = primerNombre(nombre);
  return [buttonTemplate(
    `¡Hola${n ? ` ${n}` : ''}! 🤗 Bienvenid@ a ${config.NEGOCIO_NOMBRE} 🤠\n\nCreamos chatbots con IA para WhatsApp e Instagram y un CRM para que tu negocio atienda y venda 24/7 🤖📱\n\nElige una opción o escríbeme tu pregunta 👇`,
    BOTONES_MENU(),
  )];
}

export function holaDeNuevo(nombre) {
  const n = primerNombre(nombre);
  return [buttonTemplate(`¡Hola de nuevo${n ? `, ${n}` : ''}! 😊 ¿En qué te ayudo?`, BOTONES_MENU())];
}

export const menu = () => [buttonTemplate('¿En qué te puedo ayudar? 👇', BOTONES_MENU())];

export function queHacemos() {
  return [buttonTemplate(
    `En ${config.NEGOCIO_NOMBRE} creamos agentes virtuales (chatbots) para restaurantes y negocios 🤖\n\n• Pedidos en línea y reservaciones\n• Atención 24/7 con inteligencia artificial\n• Un CRM con todos tus chats de WhatsApp e Instagram en una sola bandeja\n\nTus clientes escriben "hola" y el bot los atiende al instante 🚀`,
    BOTONES_MENU(),
  )];
}

export async function planes() {
  const lista = await obtenerPlanes();
  const prueba = Math.max(0, ...lista.map((p) => p.trialDays || 0));
  return [
    { text: `Estos son nuestros planes 💼${prueba ? `\n🎁 Todos tienen días de prueba gratis.` : ''}\nDesliza para verlos 👉` },
    genericTemplate(lista.slice(0, 10).map((p) => ({
      title: `${p.name} · ${cop(p.priceCop)}/mes`,
      subtitle: p.tagline || (p.features ?? []).slice(0, 2).join(' · '),
      image_url: config.PLANES_IMAGEN_URL || undefined,
      buttons: [
        { title: 'Ver qué incluye', payload: `${OP.PLAN}${p.code}` },
        { title: 'Lo quiero ✅', payload: `${OP.QUIERO}${p.code}` },
        { title: 'Ver en la web', url: config.SITE_URL },
      ],
    }))),
  ];
}

export async function plan(code) {
  await obtenerPlanes();
  const p = typeof code === 'object' ? code : planPorCodigo(code);
  if (!p) return planes();
  const features = (p.features ?? []).slice(0, 8).map((f) => `• ${f}`).join('\n');
  const texto = `Plan ${p.name} · ${cop(p.priceCop)}/mes\n${p.tagline ?? ''}\n\nIncluye:\n${features}${p.trialDays ? `\n\n🎁 ${p.trialDays} días de prueba gratis` : ''}${p.setupFeeCop ? `\n🛠️ Configuración (pago único): ${cop(p.setupFeeCop)}` : ''}`;
  return [quickReplies(texto, [
    { title: 'Lo quiero ✅', payload: `${OP.QUIERO}${p.code}` },
    { title: 'Ver otros planes', payload: OP.PLANES },
    { title: 'Hablar con asesor', payload: OP.ASESOR },
  ])];
}

export async function quiero(code) {
  await obtenerPlanes();
  const p = typeof code === 'object' ? code : planPorCodigo(code);
  if (!p) return planes();
  return [buttonTemplate(
    `¡Excelente elección! 🎉 Plan ${p.name}: ${cop(p.priceCop)}/mes.\n\nPuedes activarlo desde nuestra web${p.trialDays ? ` con ${p.trialDays} días de prueba gratis` : ''}, o un asesor te acompaña paso a paso 👇`,
    [
      { title: 'Activar en la web 🚀', url: config.SITE_URL },
      { title: 'Hablar con asesor 👤', payload: OP.ASESOR },
    ],
  )];
}

export function demo() {
  return [buttonTemplate(
    '¡Pruébalo tú mismo! 🤖 Escríbele "hola" a nuestro chatbot demo en WhatsApp y mira cómo atiende pedidos y reservas en segundos.',
    [
      { title: 'Probar demo 📲', url: wa(config.WHATSAPP_DEMO, 'hola') },
      { title: 'Ver sitio web 💻', url: config.SITE_URL },
      { title: 'Hablar con asesor 👤', payload: OP.ASESOR },
    ],
  )];
}

export function asesor() {
  return [buttonTemplate(
    `¡Claro! 👤 Te comunico con ${config.ASESOR_NOMBRE}. Escríbele por WhatsApp o déjanos aquí tu pregunta y te respondemos en breve.`,
    [
      { title: 'Escribir por WhatsApp', url: wa(config.WHATSAPP_ASESOR, 'Hola, vengo de Instagram 👋') },
      { title: 'Volver al menú', payload: OP.MENU },
    ],
  )];
}

export function pagos() {
  return [buttonTemplate(`Medios de pago 💳\n\n${config.MEDIOS_PAGO}`, [
    { title: 'Planes y precios 💼', payload: OP.PLANES },
    { title: 'Hablar con asesor 👤', payload: OP.ASESOR },
  ])];
}

export const gracias = () => [{ text: '¡Con gusto! 😊 Aquí estoy si necesitas algo más.' }];
export const despedida = () => [{ text: '¡Hasta pronto! 👋 Que tengas un excelente día.' }];
export const algoMas = () => [quickReplies('¿Te ayudo con algo más? 👇', ATAJOS())];

/** Cuando no hay IA (apagada, sin saldo o tope por hora): opciones en vez de silencio. */
export const sinIA = (motivo = null) => [buttonTemplate(
  motivo === 'tope'
    ? 'Para ayudarte mejor, te comunico con un asesor o elige una opción 👇'
    : 'Para darte la mejor respuesta, elige una opción o habla con un asesor 👇',
  BOTONES_MENU(),
)];

const NO_TEXTO = {
  image: '¡Gracias por la foto! 📸 Por ahora leo solo mensajes de texto. Cuéntame qué necesitas o elige una opción 👇',
  video: '¡Gracias por el video! 🎬 Por ahora leo solo texto. Cuéntame qué necesitas o elige una opción 👇',
  audio: '¡Gracias por el audio! 🎤 Por ahora no puedo escuchar notas de voz. ¿Me lo escribes? O elige una opción 👇',
  document: 'Recibí tu archivo 📎. Por ahora leo solo texto. Cuéntame qué necesitas o elige una opción 👇',
  story_mention: '¡Gracias por mencionarnos en tu historia! 💚 Si quieres un chatbot para tu negocio, elige una opción 👇',
  story_reply: '¡Gracias por responder nuestra historia! 💚 ¿En qué te ayudo? 👇',
  share: '¡Gracias por compartirlo! 🙌 ¿En qué te puedo ayudar? 👇',
  reel: '¡Gracias por compartir el reel! 🙌 ¿En qué te puedo ayudar? 👇',
};
export function noTexto(kind) {
  if (kind === 'sticker') return [{ text: '😄' }];
  return [buttonTemplate(NO_TEXTO[kind] ?? 'Por ahora leo solo mensajes de texto 🙂 Elige una opción 👇', BOTONES_MENU())];
}

/** Texto (sin IA) del DM que responde un comentario. Las respuestas privadas son de texto. */
export const dmComentario = (usuario) => `¡Hola${usuario ? ` @${usuario}` : ''}! 👋 Gracias por tu comentario. Responde este mensaje con lo que necesitas (planes, una demo o hablar con un asesor) y te ayudo enseguida 🙌`;

/** Preguntas frecuentes al abrir el chat (máx. 4) y menú fijo de Instagram. */
export const ICE_BREAKERS = () => [
  { question: '¿Qué hace ValleyTech? 🤖', payload: OP.QUE },
  { question: 'Ver planes y precios 💼', payload: OP.PLANES },
  { question: 'Quiero ver una demo', payload: OP.DEMO },
  { question: 'Hablar con un asesor 👤', payload: OP.ASESOR },
];
export const MENU_FIJO = () => [
  { type: 'postback', title: 'Planes y precios', payload: OP.PLANES },
  { type: 'postback', title: 'Ver una demo', payload: OP.DEMO },
  { type: 'postback', title: 'Hablar con asesor', payload: OP.ASESOR },
  { type: 'web_url', title: 'Sitio web', url: config.SITE_URL },
];

/** Texto legible de un mensaje de Instagram (para la memoria de la IA y los logs). */
export function textoDe(msg) {
  if (msg.text) return msg.text;
  const p = msg.attachment?.payload;
  if (p?.template_type === 'button') return p.text;
  if (p?.template_type === 'generic') return (p.elements ?? []).map((e) => e.title).join(' · ');
  return '';
}
