-- Controle de Estoque — script do banco (MySQL 8+)
-- Uso: mysql -u root -p < backend/banco.sql (PowerShell: Get-Content backend/banco.sql | mysql -u root -p). Recria o banco do zero (DROP DATABASE).
-- Senha de todos os usuários de exemplo: senha123

DROP DATABASE IF EXISTS estoque;
CREATE DATABASE estoque CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE estoque;

CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash CHAR(60) NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE categorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE produtos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(30) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  descricao TEXT NULL,
  categoria_id INT NOT NULL,
  unidade ENUM('un','kg','L','cx','pct') NOT NULL DEFAULT 'un',
  quantidade DECIMAL(10,3) NOT NULL DEFAULT 0,
  quantidade_minima DECIMAL(10,3) NOT NULL DEFAULT 0,
  preco DECIMAL(10,2) NOT NULL,
  fornecedor VARCHAR(120) NULL,
  localizacao VARCHAR(60) NULL,
  validade DATE NULL,
  imagem VARCHAR(255) NULL,
  usuario_id INT NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_produtos_quantidade CHECK (quantidade >= 0),
  CONSTRAINT chk_produtos_minima CHECK (quantidade_minima >= 0),
  CONSTRAINT chk_produtos_preco CHECK (preco >= 0),
  CONSTRAINT fk_produtos_categoria FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE RESTRICT,
  CONSTRAINT fk_produtos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE movimentacoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  produto_id INT NOT NULL,
  usuario_id INT NOT NULL,
  tipo ENUM('entrada','saida') NOT NULL,
  quantidade DECIMAL(10,3) NOT NULL,
  observacao VARCHAR(200) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_mov_quantidade CHECK (quantidade > 0),
  CONSTRAINT fk_mov_produto FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
  CONSTRAINT fk_mov_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB;

-- Usuários (senha: senha123, hash bcrypt custo 10)
INSERT INTO usuarios (nome, email, senha_hash) VALUES
('Ana Souza',   'ana@estoque.com',   '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'),
('Bruno Lima',  'bruno@estoque.com', '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG');

INSERT INTO categorias (nome) VALUES
('Alimentos'), ('Bebidas'), ('Limpeza'), ('Escritório'), ('Eletrônicos'), ('Ferramentas');

-- Datas relativas a CURDATE() para os alertas funcionarem em qualquer dia
INSERT INTO produtos (sku, nome, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, usuario_id) VALUES
('ALI-001', 'Arroz branco 5kg', 'Arroz tipo 1, pacote de 5 kg.', 1, 'pct', 40, 10, 27.90, 'Distribuidora Sinop', 'Corredor A / Prat. 1', CURDATE() + INTERVAL 180 DAY, 1),
('ALI-002', 'Feijão carioca 1kg', 'Feijão carioca tipo 1.', 1, 'pct', 6, 15, 8.49, 'Distribuidora Sinop', 'Corredor A / Prat. 2', CURDATE() + INTERVAL 20 DAY, 1),
('ALI-003', 'Leite UHT integral (caixa 12 un)', 'Caixa com 12 litros.', 1, 'cx', 3, 5, 54.90, 'Laticínios Teles Pires', 'Câmara fria', CURDATE() - INTERVAL 5 DAY, 2),
('BEB-001', 'Água mineral 500ml (caixa 12 un)', NULL, 2, 'cx', 25, 10, 18.00, 'Águas do Norte', 'Corredor B / Prat. 1', CURDATE() + INTERVAL 300 DAY, 2),
('BEB-002', 'Café torrado 500g', 'Café torrado e moído.', 2, 'pct', 12, 8, 19.90, 'Café Cerrado', 'Corredor B / Prat. 2', CURDATE() + INTERVAL 12 DAY, 1),
('LIM-001', 'Detergente neutro 500ml', NULL, 3, 'un', 48, 24, 2.79, 'Limpa Bem', 'Corredor C / Prat. 1', NULL, 1),
('LIM-002', 'Álcool 70%', 'Vendido a granel, por litro.', 3, 'L', 8.5, 10, 9.90, 'Limpa Bem', 'Corredor C / Prat. 2', CURDATE() + INTERVAL 400 DAY, 2),
('ESC-001', 'Papel A4 (caixa 10 resmas)', 'Resmas de 500 folhas, 75 g/m².', 4, 'cx', 15, 5, 189.90, 'Papelaria Central', 'Sala 2', NULL, 2),
('ESC-002', 'Caneta esferográfica azul', NULL, 4, 'un', 120, 50, 1.50, 'Papelaria Central', 'Sala 2 / Gaveta 1', NULL, 1),
('ELE-001', 'Mouse USB', 'Mouse óptico com fio.', 5, 'un', 7, 5, 39.90, 'TecInfo', 'Almoxarifado TI', NULL, 2),
('ELE-002', 'Cabo HDMI 2m', NULL, 5, 'un', 2, 4, 24.90, 'TecInfo', 'Almoxarifado TI', NULL, 1),
('FER-001', 'Parafuso 6mm', 'Vendido por quilo.', 6, 'kg', 3.25, 1, 32.00, 'Ferragens Mato Grosso', 'Galpão / Caixa 7', NULL, 2);

-- Histórico coerente com os saldos acima
INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES
(1, 1, 'entrada', 50, 'Estoque inicial'),
(1, 2, 'saida', 10, 'Requisição da cozinha'),
(2, 1, 'entrada', 20, 'Estoque inicial'),
(2, 2, 'saida', 14, 'Requisição da cozinha'),
(3, 2, 'entrada', 3, 'Estoque inicial'),
(4, 2, 'entrada', 25, 'Estoque inicial'),
(5, 1, 'entrada', 12, 'Estoque inicial'),
(6, 1, 'entrada', 48, 'Estoque inicial'),
(7, 2, 'entrada', 8.5, 'Estoque inicial'),
(8, 2, 'entrada', 15, 'Estoque inicial'),
(9, 1, 'entrada', 150, 'Estoque inicial'),
(9, 2, 'saida', 30, 'Distribuição para as salas'),
(10, 2, 'entrada', 7, 'Estoque inicial'),
(11, 1, 'entrada', 2, 'Estoque inicial'),
(12, 2, 'entrada', 5, 'Estoque inicial'),
(12, 1, 'saida', 1.75, 'Manutenção do galpão');
