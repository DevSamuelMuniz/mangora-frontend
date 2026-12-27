import { describe, expect, it } from "vitest";

import {
  convertPreviewValues,
  fillUncontrolledForm,
  isOcrTextUseful,
  parsePreviewNumber,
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
});
