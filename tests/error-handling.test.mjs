import assert from "node:assert/strict";
import { test } from "node:test";
import {
  connectionError,
  errorCode,
  errorTechnicalDetails,
  httpError,
  userFacingMessage,
} from "../src/lib/errors.ts";

test("HTTP errors log technical details but expose a friendly message", () => {
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args);

  try {
    const stack = "Error: database failure\n    at query (server.js:12:4)";
    const error = httpError(500, { message: "SQL failure", stack }, "test");

    assert.equal(
      userFacingMessage(error, "Fallback"),
      "Não foi possível concluir a operação agora. Tente novamente em instantes.",
    );
    assert.doesNotMatch(error.message, /SQL failure|database failure|server\\.js/);
    assert.equal(logged.length, 1);
    assert.match(JSON.stringify(logged[0]), /database failure/);
  } finally {
    console.error = originalError;
  }
});

test("safe errors retain machine-readable codes without exposing their details", () => {
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args);

  try {
    const error = httpError(
      409,
      { error: "limite_jornada_excedido: tripulante_id=abc123" },
      "test",
    );
    assert.equal(errorCode(error), "limite_jornada_excedido");
    assert.equal(errorTechnicalDetails(error), "limite_jornada_excedido: tripulante_id=abc123");
    assert.doesNotMatch(error.message, /limite_jornada|abc123/);
    assert.equal(logged.length, 1);
  } finally {
    console.error = originalError;
  }
});

test("unexpected errors use the friendly fallback and are logged", () => {
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args);

  try {
    const error = new Error("internal implementation detail");
    assert.equal(
      userFacingMessage(error, "Não foi possível salvar. Tente novamente."),
      "Não foi possível salvar. Tente novamente.",
    );
    assert.equal(logged.length, 1);
    assert.equal(logged[0][1], error);
  } finally {
    console.error = originalError;
  }
});

test("network errors never expose their technical details", () => {
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args);

  try {
    const error = connectionError(new TypeError("fetch failed: ECONNREFUSED"), "test");
    assert.equal(
      userFacingMessage(error, "Fallback"),
      "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
    );
    assert.doesNotMatch(error.message, /ECONNREFUSED/);
    assert.equal(logged.length, 1);
  } finally {
    console.error = originalError;
  }
});
