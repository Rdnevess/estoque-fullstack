import { Router } from 'express';
import { listarProdutos, resumoProdutos, obterProduto } from '../controllers/produtos.js';

const router = Router();

router.get('/', listarProdutos);
router.get('/resumo', resumoProdutos); // antes de '/:id'
router.get('/:id', obterProduto);

export default router;
