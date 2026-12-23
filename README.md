# ValleyTech Instagram — chatbot (v1.2)

Chatbot de ValleyTech para mensajes directos y comentarios de Instagram.
**Primero responde con menús y mensajes predefinidos. La IA solo atiende lo que esos menús no cubren.**

## Qué responde sin IA (costo cero)
| El cliente… | El bot responde |
|---|---|
| Abre el chat por primera vez | 4 preguntas frecuentes (ice breakers): ¿Qué hace ValleyTech?, Planes y precios, Demo, Asesor |
| Toca el menú fijo del chat | Planes · Demo · Asesor · Sitio web |
| "hola" | Bienvenida con 3 botones (la segunda vez: "Hola de nuevo") |
| "planes", "precios", "¿cuánto cuesta?" | Carrusel de planes (Ver qué incluye · Lo quiero · Ver en la web) |
| "el plan growth", "¿cuánto cuesta el starter?" | Detalle del plan con respuestas rápidas |
| "quiero el plan pro" | Botón para activarlo en la web o hablar con un asesor |
| "demo", "probar" | Botón al chatbot demo en WhatsApp |
| "asesor", "hablar con una persona" | Botón al WhatsApp del asesor; el bot se calla con ese cliente (o "Transferido por la IA" en el CRM) |
| "nequi", "medios de pago" | Medios de pago |
| "¿qué me puedes ofrecer?" | Qué hace ValleyTech + menú |
| "gracias", "chao", "ok" | Respuesta corta |
| Foto, audio, historia, reel | Respuesta fija + menú |
| Comenta una publicación | Respuesta pública + DM fijo (o con IA si `COMMENT_DM_CON_IA=true`) |

Los planes salen del CRM (`/api/public/plans`), igual que en la web y en el bot de WhatsApp.

## Cuándo usa IA
Solo cuando la pregunta no encaja en nada de lo anterior.
- **De dónde sale la IA:**
  - `IA=crm`: la IA y el conocimiento del CRM.
  - `IA=gemini`: Gemini local.
  - `IA=off`: nunca.
- **Tope por cliente:** `IA_MAX_POR_HORA`.
- **Caché de 24 h** para las preguntas repetidas.
- **Historial corto:** `IA_HISTORIAL`.
- Las respuestas salen sin asteriscos, porque Instagram no muestra negritas, y con 3 atajos de respuesta rápida.

## Modos
| Modo | Webhook de Instagram → | Responde con |
|---|---|---|
| `direct` | este bot `/instagram/webhook` | su token de Instagram |
| `gateway` | el CRM `/webhooks/instagram` | la API del CRM (bandeja, etiquetas, pausa del bot) |

## Logs (Railway → Deployments → View logs)
Cada mensaje deja dos líneas:
- `[in] <cliente> text: "hola"` cuando llega el mensaje.
- `[out] <cliente> menu (saludo) · 1 mensaje(s)` cuando responde. En lugar de `menu` puede decir `ia (crm)`, `ia (gemini)`, `ia (cache)` o `fijo`.

Si en Instagram ves dos respuestas pero hay un solo `[out]`, la otra no salió de este bot.

## Variables
Ver `.env.example`.
