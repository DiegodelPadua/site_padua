-- Tabela nova; sem alteração de usuários existentes ou aceite retroativo.
-- CreateTable
CREATE TABLE `aceites_cadastro` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `usuarioId` INTEGER NOT NULL,
    `termosVersao` VARCHAR(64) NOT NULL,
    `privacidadeVersao` VARCHAR(64) NOT NULL,
    `termosHash` CHAR(64) NOT NULL,
    `privacidadeHash` CHAR(64) NOT NULL,
    `termosConteudo` LONGTEXT NOT NULL,
    `privacidadeConteudo` LONGTEXT NOT NULL,
    `aceitoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `aceites_cadastro_usuarioId_key`(`usuarioId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `aceites_cadastro` ADD CONSTRAINT `aceites_cadastro_usuarioId_fkey` FOREIGN KEY (`usuarioId`) REFERENCES `usuarios`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
