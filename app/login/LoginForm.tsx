"use client";

import { FormEvent, useRef, useState } from "react";
import type { PoliticasCadastroPublicas } from "../../src/types/politicasCadastro";
import Link from "next/link";
import "./login.css";

export default function LoginForm({ politicas, cadastroDisponivel }: { politicas: PoliticasCadastroPublicas; cadastroDisponivel: boolean }) {
  const enviandoRef = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");

/* =========================================================
   ENVIO DO FORMULÁRIO
   ========================================================= */

const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  if (enviandoRef.current) return;

  /* =======================================================
     LOGIN
     =======================================================
     Será conectado ao banco depois do cadastro.
     ======================================================= */


/* =========================================================
   LOGIN DO CLIENTE - PÁDUA
   =========================================================
   Envia e-mail e senha para a API já existente.

   O servidor valida as credenciais e cria o cookie
   HttpOnly de autenticação.
   ========================================================= */

if (mode === "login") {
  const form = e.currentTarget;
  const formData = new FormData(form);

  const email = formData.get("email")?.toString().trim() || "";
  const senha = formData.get("password")?.toString() || "";

  enviandoRef.current = true;
  setEnviando(true);
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      credentials: "same-origin",

      body: JSON.stringify({
        email,
        senha,
      }),
    });

    // Lê a resposta enviada pelo authController.
    const data = await response.json();

    // Exibe a mensagem de erro da API, se houver.
    if (!response.ok) {
      alert(data.erro || "Não foi possível realizar o login.");
      return;
    }

    // O cookie de autenticação já foi criado pelo servidor.
    alert(data.mensagem || "Login realizado com sucesso!");

    // Direciona o cliente para a página inicial da loja.
    window.location.assign(new URL("/", window.location.origin).href);
  } catch (error) {
    console.error("Erro ao realizar login:", error);

    alert("Não foi possível conectar ao servidor.");
  } finally {
    enviandoRef.current = false;
    setEnviando(false);
  }

  return;
}


  /* =======================================================
     DADOS DO FORMULÁRIO DE CADASTRO
     ======================================================= */

  const form = e.currentTarget;
  const formData = new FormData(form);

  const nome = formData.get("name")?.toString().trim() || "";
  const sobrenome = formData.get("surname")?.toString().trim() || "";
  const email = formData.get("email")?.toString().trim() || "";
  const telefone = formData.get("phone")?.toString().trim() || "";
  const senha = formData.get("password")?.toString() || "";
  const confirmarSenha =
    formData.get("confirmPassword")?.toString() || "";

  /* =======================================================
     CONFIRMAÇÃO DA SENHA
     ======================================================= */

  if (senha !== confirmarSenha) {
    alert("As senhas não são iguais.");
    return;
  }

  if (!cadastroDisponivel) {
    alert("O cadastro está temporariamente indisponível. Tente novamente mais tarde.");
    return;
  }
  const aceitePoliticas = formData.get("aceitePoliticas") === "sim";
  if (politicas && !aceitePoliticas) {
    alert("Leia e aceite os Termos de Uso e confirme ciência da Política de Privacidade.");
    return;
  }

  /* =======================================================
     ENVIAR CADASTRO PARA A API
     ======================================================= */

  enviandoRef.current = true;
  setEnviando(true);
  try {
    const response = await fetch("/api/auth/cadastro", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        nome,
        sobrenome,
        email,
        telefone,
        senha,
        ...(politicas ? { aceitePoliticas, termosVersao: politicas.termosVersao, privacidadeVersao: politicas.privacidadeVersao } : {}),
      }),
    });

    /* =====================================================
       RESPOSTA DA API
       ===================================================== */

    const data = await response.json();

    if (!response.ok) {
      alert(data.erro || "Não foi possível criar sua conta.");
      return;
    }

    /* =====================================================
       CADASTRO REALIZADO
       ===================================================== */

    alert("Conta criada com sucesso!");

    form.reset();

    // Volta para a tela de login após criar a conta.
    setMode("login");
  } catch (error) {
    console.error("Erro ao realizar cadastro:", error);

    alert("Não foi possível conectar ao servidor.");
  } finally {
    enviandoRef.current = false;
    setEnviando(false);
  }
};

  return (
    <main className="loginPage">
      <header className="loginHeader">
        <Link href="/" className="loginLogo">
          PÁDUA
        </Link>

        <Link href="/" className="backHome">
          ← VOLTAR À LOJA
        </Link>
      </header>

      <section className="loginContainer">
        <div className="loginIntro">
          <span className="loginNumber">01 / ACCOUNT</span>

          <h1>
            SUA CONTA.
            <br />
            <em>SEU ESPAÇO.</em>
          </h1>

          <p>
            Acompanhe seus pedidos e mantenha seus dados cadastrais
            atualizados na Pádua.Culture.
          </p>
        </div>

        <div className="formArea">
          <div className="formTabs">
            <button
              type="button"
              className={mode === "login" ? "active" : ""}
              disabled={enviando} onClick={() => setMode("login")}
            >
              ENTRAR
            </button>

            <button
              type="button"
              className={mode === "register" ? "active" : ""}
              disabled={enviando} onClick={() => setMode("register")}
            >
              CRIAR CONTA
            </button>
          </div>

          {mode === "login" ? (
            <form className="accountForm" onSubmit={handleSubmit}>
              <div className="formTitle">
                <span>CLIENTE PÁDUA</span>
                <h2>Bem-vindo de volta.</h2>
              </div>

              <label>
                E-MAIL
                <input
                  type="email"
                  name="email"
                  placeholder="seu@email.com"
                  required
                />
              </label>

              <label>
                SENHA
                <input
                  type="password"
                  name="password"
                  placeholder="••••••••"
                  required
                />
              </label>

              <div className="formOptions">
                <label className="remember">
                  <input type="checkbox" />
                  <span>LEMBRAR DE MIM</span>
                </label>

                <button type="button" className="forgotPassword">
                  ESQUECEU A SENHA?
                </button>
              </div>

              <button type="submit" className="mainButton" disabled={enviando}>
                {enviando ? "ENTRANDO..." : "ENTRAR"}
                <span>→</span>
              </button>

              <p className="changeMode">
                Ainda não tem uma conta?
                <button type="button" disabled={enviando} onClick={() => setMode("register")}>
                  CRIAR CONTA
                </button>
              </p>
            </form>
          ) : (
            <form className="accountForm" onSubmit={handleSubmit}>
              <div className="formTitle">
                <span>NOVO CLIENTE</span>
                <h2>Faça parte da Pádua.</h2>
              </div>

              <div className="twoColumns">
                <label>
                  NOME
                  <input
                    type="text"
                    name="name"
                    placeholder="Seu nome"
                    required
                  />
                </label>

                <label>
                  SOBRENOME
                  <input
                    type="text"
                    name="surname"
                    placeholder="Seu sobrenome"
                    required
                  />
                </label>
              </div>

              <label>
                E-MAIL
                <input
                  type="email"
                  name="email"
                  placeholder="seu@email.com"
                  required
                />
              </label>

              <label>
                TELEFONE
                <input
                  type="tel"
                  name="phone"
                  placeholder="(11) 99999-9999"
                />
              </label>

              <label>
                SENHA
                <input
                  type="password"
                  name="password"
                  placeholder="Mínimo 8 caracteres"
                  minLength={8}
                  required
                />
              </label>

              <label>
                CONFIRMAR SENHA
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Digite novamente"
                  minLength={8}
                  required
                />
              </label>

              {politicas && (
                <label className="terms">
                  <input type="checkbox" name="aceitePoliticas" value="sim" required disabled={enviando} />
                  <span>
                    Li e aceito os <a href={`/termos?versao=${politicas.termosVersao}`} target="_blank" rel="noopener noreferrer">Termos de Uso</a> e estou ciente da <a href={`/privacidade?versao=${politicas.privacidadeVersao}`} target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.
                  </span>
                </label>
              )}
              {!cadastroDisponivel && <p role="alert">O cadastro está temporariamente indisponível. Tente novamente mais tarde.</p>}

              <button type="submit" className="mainButton" disabled={enviando || !cadastroDisponivel}>
                {enviando ? "CRIANDO CONTA..." : "CRIAR MINHA CONTA"}
                <span>→</span>
              </button>

              <p className="changeMode">
                Já possui uma conta?
                <button type="button" disabled={enviando} onClick={() => setMode("login")}>
                  ENTRAR
                </button>
              </p>
            </form>
          )}
        </div>
      </section>

      <footer className="loginFooter">
        <span>© 2026 PÁDUA</span>
        <span>BRASIL</span>
      </footer>
    </main>
  );
}