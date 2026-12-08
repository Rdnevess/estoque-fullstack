// routes/auth.js
import { Router } from 'express';
import { registrar, login, eu } from '../controllers/auth.js';
import { exigirLogin } from '../middlewares/auth.js';

const router = Router();
router.post('/registrar', registrar);
router.post('/login', login);
router.get('/eu', exigirLogin, eu);

export default router;
