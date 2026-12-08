import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

export const UPLOADS_DIR = fileURLToPath(new URL('../uploads', import.meta.url));
mkdirSync(UPLOADS_DIR, { recursive: true });

const EXTENSOES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const armazenamento = multer.diskStorage({
  destination: UPLOADS_DIR,
  // nome aleatório: nunca usamos o nome enviado pelo usuário
  filename: (req, arquivo, cb) => cb(null, `${randomUUID()}${EXTENSOES[arquivo.mimetype]}`),
});

export const uploadImagem = multer({
  storage: armazenamento,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, arquivo, cb) => {
    if (EXTENSOES[arquivo.mimetype]) return cb(null, true);
    const erro = new Error('Formato inválido. Envie JPG, PNG ou WEBP.');
    erro.status = 400;
    return cb(erro);
  },
}).single('imagem');
