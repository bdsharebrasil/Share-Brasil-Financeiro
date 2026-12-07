import { expect, test } from "@playwright/test";

const fixture = "/tests/browser/fixtures/workflows.html";

test("seleciona uma aeronave usando apenas o teclado", async ({ page }) => {
  await page.goto(`${fixture}?view=keyboard`);
  await page.getByRole("combobox").focus();
  await page.keyboard.press("Enter");
  const busca = page.getByPlaceholder("Buscar aeronave...");
  await busca.fill("PT-ABC");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Aeronave selecionada")).toHaveText("a1");
});

test("permite abrir uma aba em viewport estreito sem perder a navegação", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(`${fixture}?view=tabs`);
  await page.getByRole("tab", { name: "Documentos" }).click();
  await expect(page.getByText("Conteúdo de documentos")).toBeVisible();
  const overflow = await page.getByRole("tablist", { name: "Seções de teste" }).evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(overflow.clientWidth).toBeLessThanOrEqual(320);
  await expect(page.getByRole("tab", { name: "Documentos" })).toHaveAttribute("aria-selected", "true");
});

test("recupera o rascunho do plano após recarregar", async ({ page }) => {
  await page.goto(`${fixture}?view=draft`);
  const origem = page.getByRole("textbox", { name: "Origem do voo" });
  await origem.fill("SBSP");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Origem do voo" })).toHaveValue("SBSP");
});

test("retenta o upload falho usando o mesmo arquivo sem selecioná-lo outra vez", async ({ page }) => {
  await page.goto(`${fixture}?view=upload`);
  await page.getByRole("button", { name: "Adicionar arquivo" }).click();
  const input = page.getByLabel("Selecionar arquivos");
  await input.setInputFiles({ name: "comprovante.pdf", mimeType: "application/pdf", buffer: Buffer.from("arquivo de teste") });
  await expect(page.getByText("Não foi possível enviar o anexo.")).toBeVisible();
  await expect(page.getByLabel("Tentativas de upload")).toHaveText("1");
  await page.getByRole("button", { name: "Tentar novamente: comprovante.pdf" }).click();
  await expect(page.getByLabel("Tentativas de upload")).toHaveText("2");
  await expect(page.getByLabel("URL do anexo")).toHaveText("https://arquivos.invalid/comprovante.pdf");
});
