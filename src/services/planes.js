import axios from 'axios';
import config from '../config/env.js';
import { normalizar } from './conversacion.js';

/**
 * Planes de ValleyTech: los mismos de la web y del bot de WhatsApp.
 * Se leen del CRM (GET {CRM_BASE_URL}/api/public/plans, caché de 10 min). Si el CRM
 * no responde o no está configurado, se usan los de respaldo.
 */
export const PLANES_RESPALDO = [
  { code: 'starter', name: 'Starter', tagline: 'Para empezar a vender por WhatsApp sin perder pedidos', priceCop: 149900, setupFeeCop: 249000, trialDays: 3,
    features: ['1 número de WhatsApp Business', '1 chatbot con menús y catálogo', 'Bandeja compartida para 2 asesores', 'Hasta 2.000 contactos', 'Plantillas y respuestas rápidas', 'Soporte por WhatsApp'] },
  { code: 'growth', name: 'Growth', tagline: 'Para negocios que ya venden todos los días', priceCop: 249900, setupFeeCop: 349000, trialDays: 5,
    features: ['Hasta 2 números de WhatsApp', '2 chatbots con IA entrenada con tu información', 'Bandeja para 5 asesores', 'Hasta 10.000 contactos', 'Campañas masivas con plantillas', 'Soporte prioritario'] },
  { code: 'pro', name: 'Pro', tagline: 'Para equipos y varias sedes o marcas', priceCop: 399900, setupFeeCop: 499000, trialDays: 7,
    features: ['Hasta 5 números o marcas', '5 chatbots con IA', 'Bandeja para 15 asesores', 'Hasta 50.000 contactos', 'Campañas, etiquetas y embudo', 'Instagram en la misma bandeja'] },
];

let cache = { planes: PLANES_RESPALDO, at: 0 };

export async function obtenerPlanes() {
  if (Date.now() - cache.at < 10 * 60 * 1000) return cache.planes;
  cache.at = Date.now();
  if (!config.CRM_BASE_URL) return cache.planes;
  try {
    const { data } = await axios.get(`${config.CRM_BASE_URL}/api/public/plans`, { timeout: 8000 });
    const items = (data?.items ?? []).filter((p) => p?.code && p.active !== false && Number(p.priceCop) > 0);
    if (items.length) cache = { planes: items.map((p) => ({ ...p, features: Array.isArray(p.features) ? p.features : [] })), at: Date.now() };
  } catch (error) {
    console.warn('[planes] No se pudieron leer los planes del CRM; se usan los de respaldo:', error.message);
  }
  return cache.planes;
}

export const planPorCodigo = (code, planes = cache.planes) => planes.find((p) => p.code === code) ?? null;

/** "el plan growth", "starter", "pro" → plan; null si no nombra ninguno. */
export function planEnTexto(texto, planes = cache.planes) {
  const t = normalizar(texto);
  for (const p of planes) {
    const nombre = normalizar(p.name);
    if (nombre === 'pro' || p.code === 'pro') { if (/\b(plan )?pro\b/.test(t) && !/\bpro(ducto|grama|fesional|mocion)/.test(t)) return p; continue; }
    if (new RegExp(`\\b(${p.code}|${nombre})\\b`).test(t)) return p;
  }
  return null;
}
