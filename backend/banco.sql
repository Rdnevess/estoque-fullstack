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
  marca VARCHAR(60) NOT NULL,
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
  INDEX idx_produtos_marca (marca),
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

-- INÍCIO DADOS GERADOS
-- Bloco provisório; será substituído por: npm run gerar-dados
INSERT INTO usuarios (nome, email, senha_hash) VALUES
('Ana Souza',   'ana@estoque.com',   '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'),
('Bruno Lima',  'bruno@estoque.com', '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG');

INSERT INTO categorias (nome) VALUES
('Alimentos'), ('Bebidas'), ('Limpeza'), ('Escritório'), ('Eletrônicos'), ('Ferramentas');

INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, usuario_id) VALUES
('ALI-001', 'Arroz branco 5kg', 'Camil', 'Arroz tipo 1, pacote de 5 kg.', 1, 'pct', 40, 10, 27.90, 'Distribuidora Sinop', 'Corredor A / Prat. 1', CURDATE() + INTERVAL 180 DAY, 1);

INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES
(1, 1, 'entrada', 40, 'Estoque inicial');
-- FIM DADOS GERADOS
