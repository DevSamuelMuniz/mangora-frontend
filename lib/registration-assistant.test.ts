import { describe, expect, it } from "vitest";

import {
  convertPreviewValues,
  fillUncontrolledForm,
  formatMoneyForInput,
  isOcrTextUseful,
  matchAssistantOrder,
  parsePreviewNumber,
  previewValueToString,
} from "./registration-assistant";

describe("registration assistant lib", () => {
  it("OCR útil exige texto de verdade, não ruído", () => {
    expect(isOcrTextUseful("Pizza calabresa R$ 54,90\nPizza mussarela R$ 44,90")).toBe(true);
    expect(isOcrTextUseful("### @@")).toBe(false);
    expect(isOcrTextUseful("")).toBe(false);
  });

  it("número da prévia aceita vírgula brasileira", () => {
    expect(parsePreviewNumber("54,90")).toBe(54.9);
    expect(parsePreviewNumber("R$ 1.234,56")).toBe(1234.56);
    expect(parsePreviewNumber("")).toBeUndefined();
  });

  it("converte prévia editada para campos do formulário", () => {
    const fields = convertPreviewValues(
      "product",
      { name: "Pizza calabresa", price: "54,90", stock: "30", category: "Pizzas" },
      [],
    );
    expect(fields).toEqual({
      name: "Pizza calabresa",
      price: 54.9,
      stock: 30,
      category: "Pizzas",
    });
  });

  it("preenche formulário não controlado e casa categoria pelo texto", () => {
    document.body.innerHTML = `
      <form id="f">
        <input name="name" />
        <input name="price" type="number" />
        <select name="categoryId">
          <option value="">Selecione</option>
          <option value="cat-1">Pizzas</option>
          <option value="cat-2">Bebidas</option>
        </select>
      </form>`;
    const form = document.getElementById("f") as HTMLFormElement;
    const notApplied = fillUncontrolledForm(
      form,
      { name: "Pizza calabresa", price: 54.9, category: "pizzas", unit: "kg" },
      { name: "name", price: "price", category: "categoryId" },
    );
    expect((form.elements.namedItem("name") as HTMLInputElement).value).toBe("Pizza calabresa");
    expect((form.elements.namedItem("categoryId") as HTMLSelectElement).value).toBe("cat-1");
    expect(notApplied).toEqual(["unit"]);
    expect((form.elements.namedItem("price") as HTMLInputElement).value).toBe("54.90");
  });

  it("categoria fora da lista não é aplicada em silêncio", () => {
    document.body.innerHTML = `
      <form id="f"><select name="categoryId"><option value="">Selecione</option><option value="cat-1">Pizzas</option></select></form>`;
    const form = document.getElementById("f") as HTMLFormElement;
    const notApplied = fillUncontrolledForm(
      form,
      { category: "Sobremesas" },
      { category: "categoryId" },
    );
    expect(notApplied).toEqual(["category"]);
    expect((form.elements.namedItem("categoryId") as HTMLSelectElement).value).toBe("");
  });

  it("dinheiro na prévia e no campo sai com duas casas", () => {
    expect(previewValueToString(54.9, true)).toBe("54,90");
    expect(previewValueToString(54, true)).toBe("54,00");
    expect(formatMoneyForInput(54.9)).toBe("54,90");
    expect(previewValueToString(2.5)).toBe("2,5");
  });

  it("casa cliente e itens do catálogo no novo pedido sem inventar cadastro", () => {
    const matched = matchAssistantOrder(
      {
        customerName: "Maria Silva",
        items: [
          { description: "pizza calabresa", quantity: 2, unitPrice: 54.9 },
          { description: "bolo de casamento", quantity: 1, unitPrice: 300 },
        ],
        depositPaid: 50,
      },
      [{ id: "c1", name: "Maria Silva", phone: "81999998888" }],
      [{ id: "p1", name: "Pizza Calabresa", price: 54.9, trackStock: false }],
    );
    expect(matched.customerId).toBe("c1");
    expect(matched.items).toEqual([{ productId: "p1", quantity: 2 }]);
    expect(matched.notApplied).toEqual(["items", "depositPaid"]);
  });

  it("cliente fora do cadastro volta para conferir", () => {
    const matched = matchAssistantOrder(
      { customerName: "João Novo", items: [] },
      [{ id: "c1", name: "Maria Silva" }],
      [],
    );
    expect(matched.customerId).toBeNull();
    expect(matched.notApplied).toEqual(["customerName"]);
  });
});
