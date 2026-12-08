import { Router } from 'express';
import {
  listarProdutos, resumoProdutos, obterProduto, criarProduto, atualizarProduto, excluirProduto, enviarImagem,
} from '../controllers/produtos.js';
import { listarMovimentacoes, criarMovimentacao } from '../controllers/movimentacoes.js';
import { exigirLogin } from '../middlewares/auth.js';
import { uploadImagem } from '../middlewares/upload.js';

const router = Router();

router.get('/', listarProdutos);
router.get('/resumo', resumoProdutos); // antes de '/:id'
router.get('/:id', obterProduto);
router.post('/', exigirLogin, criarProduto);
router.put('/:id', exigirLogin, atualizarProduto);
router.delete('/:id', exigirLogin, excluirProduto);
router.get('/:id/movimentacoes', listarMovimentacoes);
router.post('/:id/movimentacoes', exigirLogin, criarMovimentacao);
router.post('/:id/imagem', exigirLogin, uploadImagem, enviarImagem);

export default router;
