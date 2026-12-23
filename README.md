# ValleyTech Instagram — chatbot (v1.1)

Chatbot de ValleyTech para mensajes directos y comentarios de Instagram, con IA (Gemini).

## Dos formas de funcionar

| Modo | Webhook de Instagram apunta a… | El bot responde con… | Cuándo usarlo |
|---|---|---|---|
| `direct` (por defecto) | este bot: `https://<dominio>/instagram/webhook` | su propio token de Instagram | Ahora, para volver a tener el bot en línea |
| `gateway` | el CRM: `https://<crm>/webhooks/instagram` | la API del CRM (`CRM_API_KEY`) | Con la bandeja de Instagram del CRM v3.5: los chats se ven en el CRM, con etiquetas "Respondido por la IA" / "Transferido por la IA" y pausa del bot cuando responde una persona |

El modo se elige solo: si `CRM_BASE_URL` tiene valor, es `gateway`.

## Qué hace

- Responde los mensajes directos con la IA, con "escribiendo…" y una pausa según el largo de la respuesta (2 s / 5 s / 8 s).
- Fotos, audios, videos, menciones en historias y publicaciones compartidas: respuesta fija (la IA solo lee texto).
- Comentarios: responde en público ("Te escribimos por DM") y le escribe por DM con la IA (respuesta privada, una por comentario).
- Responde `200` a Meta de inmediato, verifica la firma `X-Hub-Signature-256`, ignora ecos y reintentos.

## Variables

Mira `.env.example`. Mínimo para el modo `direct`: `INSTAGRAM_ACCOUNT_ID`, `INSTAGRAM_ACCESS_TOKEN`, `VERIFY_TOKEN`, `META_APP_SECRET` y `GEMINI_API_KEY`.

## Rutas

- `GET/POST /instagram/webhook` — webhook de Meta (modo direct)
- `POST /crm/events` — eventos del CRM (modo gateway)

## Arranque

```
npm install
npm start
```
