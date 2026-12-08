import { Router } from 'express';
import { listarCategorias } from '../controllers/categorias.js';

const router = Router();
router.get('/', listarCategorias);

export default router;
