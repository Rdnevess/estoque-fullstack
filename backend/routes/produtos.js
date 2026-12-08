import { Router } from 'express';
import {
  listarProdutos, resumoProdutos, obterProduto, criarProduto, atualizarProduto, excluirProduto,
} from '../controllers/produtos.js';
import { exigirLogin } from '../middlewares/auth.js';

const router = Router();

router.get('/', listarProdutos);
router.get('/resumo', resumoProdutos); // antes de '/:id'
router.get('/:id', obterProduto);
router.post('/', exigirLogin, criarProduto);
router.put('/:id', exigirLogin, atualizarProduto);
router.delete('/:id', exigirLogin, excluirProduto);

export default router;
