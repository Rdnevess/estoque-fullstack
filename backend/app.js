import express from 'express';
import cors from 'cors';
import rotasCategorias from './routes/categorias.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';

const origens = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = express();

app.use(cors({ origin: origens }));
app.use(express.json({ limit: '100kb' }));

app.use('/categorias', rotasCategorias);

app.use(rotaNaoEncontrada);
app.use(tratarErros);

export default app;
