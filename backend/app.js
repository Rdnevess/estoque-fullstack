import express from 'express';
import cors from 'cors';
import rotasAuth from './routes/auth.js';
import rotasCategorias from './routes/categorias.js';
import rotasProdutos from './routes/produtos.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';
import { UPLOADS_DIR } from './middlewares/upload.js';

const origens = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();

app.use(cors({ origin: origens }));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(UPLOADS_DIR, {
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
}));

app.use('/auth', rotasAuth);
app.use('/categorias', rotasCategorias);
app.use('/produtos', rotasProdutos);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;
