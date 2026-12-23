import express from 'express';
import config from './config/env.js';
import InstagramRoutes from './routes/instagramRoutes.js';

const app = express();
// Se guarda el cuerpo crudo (Buffer): la firma de Meta y la del CRM se calculan sobre él.
app.use(express.json({
  limit: '5mb',
  verify: (req, res, buf) => {
    req.rawBody = Buffer.from(buf);
  },
}));
app.use(express.urlencoded({ limit: '5mb', extended: true }));

app.use('/', InstagramRoutes);

app.get('/', (req, res) => {
  res.send(`<pre>ValleyTech Instagram v1.2 · modo ${config.CRM_MODE} · IA ${config.IA}</pre>`);
});

app.listen(config.PORT, () => {
  console.log(`Server is listening on port:  ${config.PORT} · modo ${config.CRM_MODE} · IA ${config.IA}`);
  if (config.IA === 'crm' && !config.CRM_BASE_URL) console.warn('⚠️ IA=crm pero falta CRM_BASE_URL');
  if (!config.INSTAGRAM_ACCESS_TOKEN && config.CRM_MODE !== 'gateway') console.warn('⚠️ Falta INSTAGRAM_ACCESS_TOKEN');
  if (!config.INSTAGRAM_ACCOUNT_ID && config.CRM_MODE !== 'gateway') console.warn('⚠️ Falta INSTAGRAM_ACCOUNT_ID (o INSTAGRAM_APP_ID) con el ID de la cuenta 17841…');
  if (!config.VERIFY_TOKEN) console.warn('⚠️ Falta VERIFY_TOKEN: Meta no podrá verificar el webhook');
});
