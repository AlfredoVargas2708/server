import assert from "node:assert/strict";
import { test } from "node:test";

process.env.DATABASE_URL ||= "postgres://localhost/test";

const { DatabaseController } = await import("../controllers/database.controller.js");
const { Element, LegoSet, Operation, sequelize } = await import("../database/models.js");

test("editOperation permite quitar el set sin buscar un set null", async (t) => {
  const transaction = {};
  const op = {
    update: t.mock.fn(async () => {}),
    reload: t.mock.fn(async () => op),
  };
  t.mock.method(sequelize, "transaction", async (callback) => callback(transaction));
  t.mock.method(Operation, "findByPk", async () => op);
  const findSet = t.mock.method(LegoSet, "findByPk", async () => null);

  assert.equal(await DatabaseController.editOperation(15, "set_num", null), op);
  assert.equal(findSet.mock.callCount(), 0);
  assert.deepEqual(op.update.mock.calls[0].arguments, [
    { set_num: null },
    { transaction },
  ]);
  assert.equal(op.reload.mock.calls[0].arguments[0].transaction, transaction);

  const instance = Operation.build({
    task: 1,
    set_num: null,
    element_id: "1",
    pedido: false,
    completo: false,
    cantidad: 1,
  });
  await instance.validate();
});

test("editOperation sigue validando referencias no nulas y element_id", async (t) => {
  t.mock.method(sequelize, "transaction", async (callback) => callback({}));
  const op = { update: t.mock.fn(async () => {}), reload: t.mock.fn(async () => op) };
  t.mock.method(Operation, "findByPk", async () => op);
  const findSet = t.mock.method(LegoSet, "findByPk", async (id) =>
    id === "123-1" ? {} : null,
  );
  const findElement = t.mock.method(Element, "findByPk", async () => null);

  assert.equal(await DatabaseController.editOperation(15, "set_num", "123-1"), op);
  assert.equal(findSet.mock.calls[0].arguments[0], "123-1");
  await assert.rejects(
    DatabaseController.editOperation(15, "set_num", "missing"),
    /set_num "missing" no existe/,
  );
  await assert.rejects(
    DatabaseController.editOperation(15, "element_id", null),
    /element_id "null" no existe/,
  );
  assert.equal(findElement.mock.calls[0].arguments[0], null);
  assert.equal(op.update.mock.callCount(), 1);
});
