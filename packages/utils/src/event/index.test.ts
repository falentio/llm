import { describe, expect, test } from "vitest";
import { createEvent, EventEmitter } from "./index.ts";

const tick = () => Promise.resolve();

describe("EventEmitter", () => {
  test("emit invokes registered listener with data", async () => {
    const emitter = new EventEmitter();

    const userCreated = createEvent<{ id: string; name: string }>("user:created");

    let received: unknown;
    emitter.on(userCreated, (data) => {
      received = data;
    });

    emitter.emit(userCreated, { id: "1", name: "Alice" });
    await tick();

    expect(received).toEqual({ id: "1", name: "Alice" });
  });

  test("multiple listeners on same event all fire", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("data");

    const received: string[] = [];
    emitter.on(ev, (d) => received.push(`a:${d}`));
    emitter.on(ev, (d) => received.push(`b:${d}`));

    emitter.emit(ev, "hello");
    await tick();

    expect(received).toEqual(["a:hello", "b:hello"]);
  });

  test("emit does nothing when no listeners are registered", () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("nobody");

    expect(() => emitter.emit(ev, "data")).not.toThrow();
  });

  test("on returns a function that unregisters the listener", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("data");

    const received: string[] = [];
    const unlisten = emitter.on(ev, (d) => received.push(d));

    emitter.emit(ev, "first");
    await tick();
    unlisten();
    emitter.emit(ev, "second");

    expect(received).toEqual(["first"]);
  });

  test("one event does not trigger listeners of another event", async () => {
    const emitter = new EventEmitter();
    const a = createEvent<string>("a");
    const b = createEvent<string>("b");

    let bReceived: string | undefined;
    emitter.on(b, (d) => {
      bReceived = d;
    });

    emitter.emit(a, "data");
    await tick();

    expect(bReceived).toBeUndefined();
  });

  test("listener errors are caught and sent to onError handler", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("fail");

    const errors: unknown[] = [];
    const errorEvents: string[] = [];
    emitter.onError((error, event) => {
      errors.push(error);
      errorEvents.push(event);
    });

    emitter.on(ev, () => {
      throw new Error("boom");
    });

    emitter.emit(ev, "data");
    await tick();
    await tick();

    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(Error);
    expect((errors[0] as Error).message).toBe("boom");
    expect(errorEvents).toEqual(["fail"]);
  });

  test("onError returns a function that unregisters the error handler", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("fail");

    const errors: unknown[] = [];
    const unlisten = emitter.onError((error) => {
      errors.push(error);
    });

    emitter.on(ev, () => {
      throw new Error("first");
    });
    emitter.emit(ev, "x");
    await tick();
    await tick();
    unlisten();

    emitter.on(ev, () => {
      throw new Error("second");
    });
    emitter.emit(ev, "x");

    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe("first");
  });

  test("async listener rejections are caught and sent to onError handler", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("asyncFail");

    const errors: unknown[] = [];
    emitter.onError((error) => {
      errors.push(error);
    });

    emitter.on(ev, async () => {
      throw new Error("async boom");
    });

    emitter.emit(ev, "data");
    await tick();
    await tick();
    await tick();
    await tick();

    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe("async boom");
  });

  test("multiple onError handlers all fire", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("multiError");

    const errors: unknown[] = [];
    emitter.onError((error) => errors.push(error));
    emitter.onError((error) => errors.push(error));

    emitter.on(ev, () => {
      throw new Error("boom");
    });
    emitter.emit(ev, "x");
    await tick();
    await tick();

    expect(errors).toHaveLength(2);
    expect((errors[0] as Error).message).toBe("boom");
    expect((errors[1] as Error).message).toBe("boom");
  });

  test("throwing error handler does not prevent other error handlers from firing", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("throwErrorHandler");

    const errors: unknown[] = [];
    emitter.onError(() => {
      throw new Error("oops");
    });
    emitter.onError((error) => errors.push(error));

    emitter.on(ev, () => {
      throw new Error("boom");
    });
    emitter.emit(ev, "x");
    await tick();
    await tick();

    expect(errors).toHaveLength(1);
    expect((errors[0] as Error).message).toBe("boom");
  });

  test("listener that calls unlisten on itself does not affect other listeners", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("selfRemove");

    const aCalls: string[] = [];
    const bCalls: string[] = [];
    const unlisten = emitter.on(ev, (d: string) => {
      aCalls.push(d);
      unlisten();
    });
    emitter.on(ev, (d: string) => bCalls.push(d));

    emitter.emit(ev, "x");
    await tick();

    expect(aCalls).toEqual(["x"]);
    expect(bCalls).toEqual(["x"]);

    emitter.emit(ev, "y");
    await tick();

    expect(aCalls).toEqual(["x"]);
    expect(bCalls).toEqual(["x", "y"]);
  });

  test("registering the same callback reference twice fires it once", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("dedup");

    let count = 0;
    const handler = () => {
      count++;
    };
    emitter.on(ev, handler);
    emitter.on(ev, handler);

    emitter.emit(ev, "x");
    await tick();

    expect(count).toBe(1);
  });

  test("onError handler is not called when no error occurs", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("ok");

    const errors: unknown[] = [];
    emitter.onError((error) => errors.push(error));

    emitter.on(ev, () => {});
    emitter.emit(ev, "x");
    await tick();

    expect(errors).toHaveLength(0);
  });

  test("throwing listener does not prevent other listeners from firing", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("throwDoesNotBlock");

    const received: string[] = [];
    emitter.on(ev, () => received.push("a"));
    emitter.on(ev, () => {
      throw new Error("boom");
    });
    emitter.on(ev, () => received.push("c"));

    emitter.emit(ev, "x");
    await tick();

    expect(received).toEqual(["a", "c"]);
  });

  test("reusing event name after all listeners are removed works correctly", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("reuse");

    const u1 = emitter.on(ev, () => {});
    u1();

    const calls: string[] = [];
    const u2 = emitter.on(ev, (d) => calls.push(d));
    emitter.emit(ev, "first");
    await tick();
    expect(calls).toEqual(["first"]);

    u2();

    const calls2: string[] = [];
    emitter.on(ev, (d) => calls2.push(d));
    emitter.emit(ev, "second");
    await tick();
    expect(calls2).toEqual(["second"]);
  });

  test("unlisten is idempotent", () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("idempotent");

    const unlisten = emitter.on(ev, () => {});
    unlisten();
    expect(() => unlisten()).not.toThrow();
  });

  test("async handler that resolves does not call error handler", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("asyncOk");

    const errors: unknown[] = [];
    emitter.onError((error) => errors.push(error));

    emitter.on(ev, async () => "fine");
    emitter.emit(ev, "x");
    await tick();
    await tick();

    expect(errors).toHaveLength(0);
  });

  test("recursive emit does not infinite-loop", async () => {
    const emitter = new EventEmitter();
    const ev = createEvent<string>("loop");

    let callCount = 0;
    emitter.on(ev, () => {
      callCount++;
      if (callCount < 3) {
        emitter.emit(ev, "again");
      }
    });

    emitter.emit(ev, "first");
    await tick();
    await tick();
    await tick();
    await tick();
    await tick();

    expect(callCount).toBe(3);
  });
});
