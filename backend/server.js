import 'dotenv/config';

if (!process.env.JWT_SECRET) {
  console.error('ERRO: defina JWT_SECRET no arquivo backend/.env (copie de .env.example).');
  process.exit(1);
}

const { default: app } = await import('./app.js');
const porta = Number(process.env.PORT ?? 3000);

app.listen(porta, () => {
  console.log(`API do Controle de Estoque em http://localhost:${porta}`);
});
