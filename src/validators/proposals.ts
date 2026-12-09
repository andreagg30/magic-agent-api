import { body, param, query } from "express-validator";

const optional = { nullable: true, checkFalsy: true } as const;

export const selectProposalValidator = [
  body("email").isString().bail().trim().isEmail().isLength({ max: 254 }),
  body("selectedVariation").exists({ values: "undefined" }).bail()
    .custom((value) => value === null || (typeof value === "object" && !Array.isArray(value))),
  body("selectedExtras").isArray(),
  body("selectedExtras.*").isObject({ strict: true }),
  body("party").isArray(),
  body("party.*").isObject({ strict: true }),
  ...partyMemberValidators("party.*"),
  body("billingAddress").isObject({ strict: true }),
  body("billingAddress.country").exists({ values: "undefined" }).bail()
    .custom((value) => value === null || (
      typeof value === "object" && !Array.isArray(value) &&
      typeof value.label === "string" &&
      (typeof value.value === "string" || typeof value.value === "number")
    )),
  ...["line1", "line2", "city", "state", "zip", "phone"].map((field) =>
    body(`billingAddress.${field}`).isString()),
  body().custom((payload) => {
    const options = [payload.selectedVariation, ...(Array.isArray(payload.selectedExtras) ? payload.selectedExtras : [])].filter((option) => option !== null);
    for (const option of options) {
      if (!option || !Number.isInteger(option.index) || option.index < 0 ||
        (option.products != null && !Array.isArray(option.products)) ||
        (option.total != null && !/^(\d+)(\.\d{1,2})?$/.test(String(option.total))) ||
        Number(option.total) >= 1_000_000_000_000) {
        throw new Error("Each selection requires a nonnegative integer index, optional products array and optional nonnegative total with at most two decimals");
      }
    }
    return true;
  }),
  ...["selectedVariation.products.*", "selectedExtras.*.products.*"].flatMap((path) => [
    body(path).isObject({ strict: true }).bail().custom((product) => {
      const id = product.productId ?? product.product?.id;
      if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        throw new Error("A valid productId or product.id is required");
      }
      if (product.productId && product.product?.id && product.productId !== product.product.id) {
        throw new Error("productId and product.id must match");
      }
      return true;
    }),
    ...["addAdditionalInfo", "showNotes"].map((field) =>
      body(`${path}.${field}`).optional().isBoolean({ strict: true })),
    ...["fromDate", "toDate", "date"].map((field) =>
      body(`${path}.${field}`).optional({ checkFalsy: true }).isISO8601({ strict: true, strictSeparator: true })),
    body(`${path}.notes`).optional().isString(),
  ]),
];

export const getProposalsValidator = [
  query("showAll")
    .optional()
    .isIn(["true", "false"])
    .withMessage("showAll debe ser true o false"),
  query("isPackage")
    .optional()
    .isIn(["true", "false"])
    .withMessage("isPackage debe ser true o false"),
  query("parentId")
    .optional()
    .isUUID()
    .withMessage("parentId debe ser un UUID válido"),
  query("isReservation")
    .optional()
    .isIn(["true", "false"])
    .withMessage("isReservation debe ser true o false"),
];

export const proposalIdParamValidator = [
  param("id").isUUID().withMessage("El id de la propuesta debe ser un UUID válido"),
];

export const proposalResponseIdParamValidator = [
  param("responseId")
    .isUUID()
    .withMessage("El responseId debe ser un UUID válido"),
];

export const saveProposalValidator = [
  body("style")
    .optional({ nullable: true })
    .isInt({ min: 1, max: 2147483647 })
    .withMessage("style debe ser un id entero positivo de catalog o null"),
  ...proposalOptionValidators("extras", "addExtras"),
  ...proposalOptionValidators("variations", "addVariations"),
  body("parentId")
    .optional(optional)
    .isUUID()
    .withMessage("parentId debe ser un UUID válido"),
  body("responseId")
    .optional(optional)
    .isUUID()
    .withMessage("responseId debe ser un UUID válido"),
  body("name")
    .optional({ nullable: true })
    .isString()
    .withMessage("name debe ser texto")
    .isLength({ max: 100 })
    .withMessage("name no puede exceder 100 caracteres"),
  body("description")
    .optional({ nullable: true })
    .isString()
    .withMessage("description debe ser texto"),
  body("total")
    .optional(optional)
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("total debe ser un número con máximo 2 decimales")
    .custom((value) => Math.abs(Number(value)) < 1_000_000_000_000)
    .withMessage("total excede el máximo permitido"),
  body("expirationDate")
    .optional({ values: "null" })
    .isString()
    .bail()
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage("expirationDate debe tener formato ISO 8601")
    .bail()
    .matches(/T\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/)
    .withMessage("expirationDate debe incluir hora y zona horaria"),
  body("oldPrice").customSanitizer((value) =>
    value === null || (typeof value === "string" && value.trim() === "")
      ? undefined
      : value,
  ),
  body("oldPrice")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("oldPrice debe ser un número con máximo 2 decimales")
    .bail()
    .custom((value) => Math.abs(Number(value)) < 1_000_000_000_000)
    .withMessage("oldPrice excede el máximo permitido"),
  body("totalType")
    .optional(optional)
    .isInt()
    .withMessage("totalType debe ser un entero"),
  body("statusId")
    .optional(optional)
    .isInt()
    .withMessage("statusId debe ser un entero"),
  body("isActive")
    .isBoolean({ strict: true })
    .withMessage("isActive debe ser booleano"),
  body("isPackage")
    .optional({ nullable: true })
    .isBoolean({ strict: true })
    .withMessage("isPackage debe ser booleano"),
  body("showMainPage")
    .optional({ nullable: true })
    .isBoolean({ strict: true })
    .withMessage("showMainPage debe ser booleano"),
  body("images")
    .optional({ nullable: true })
    .isArray()
    .withMessage("images debe ser un arreglo"),
  body("images.*")
    .isObject()
    .withMessage("Cada imagen debe ser un objeto")
    .custom((image: { src?: unknown }) => {
      const src = typeof image.src === "string" ? image.src.trim() : "";
      if (!src) throw new Error("Cada imagen debe incluir src");
      return true;
    }),
  body("images.*.name")
    .optional(optional)
    .isString()
    .withMessage("El nombre de la imagen debe ser texto"),
  body("showParty")
    .optional({ nullable: true })
    .isBoolean({ strict: true })
    .withMessage("showParty debe ser booleano"),
  body("notes")
    .optional({ nullable: true })
    .isString()
    .withMessage("notes debe ser texto"),
  body("gralPartyNumber")
    .optional(optional)
    .isInt({ min: 0 })
    .withMessage("gralPartyNumber debe ser un entero mayor o igual a 0"),
  body("gralPartyChildren")
    .optional(optional)
    .isInt({ min: 0 })
    .withMessage("gralPartyChildren debe ser un entero mayor o igual a 0"),

  body("users")
    .optional({ nullable: true })
    .isArray()
    .withMessage("users debe ser un arreglo"),
  body("users.*").isUUID().withMessage("Cada elemento de users debe ser un UUID válido"),
  body("users")
    .optional({ nullable: true })
    .custom((users: string[]) => new Set(users).size === users.length)
    .withMessage("users no puede contener ids repetidos"),

  body("products")
    .optional({ nullable: true })
    .isArray()
    .withMessage("products debe ser un arreglo"),
  body("products.*.productId")
    .optional(optional)
    .isUUID()
    .withMessage("productId debe ser un UUID válido"),
  body("products.*.addAdditionalInfo")
    .optional({ nullable: true })
    .isBoolean({ strict: true })
    .withMessage("addAdditionalInfo debe ser booleano"),
  body("products.*.fromDate")
    .optional(optional)
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage("fromDate debe tener formato YYYY-MM-DD"),
  body("products.*.toDate")
    .optional(optional)
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage("toDate debe tener formato YYYY-MM-DD"),
  body("products.*.date")
    .optional(optional)
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage("date debe tener formato YYYY-MM-DD"),
  body("products.*.newParty")
    .optional({ nullable: true })
    .isBoolean({ strict: true })
    .withMessage("newParty debe ser booleano"),
  body("products.*.showNotes")
    .optional({ nullable: true })
    .isBoolean({ strict: true })
    .withMessage("showNotes debe ser booleano"),
  body("products.*.notes")
    .optional({ nullable: true })
    .isString()
    .withMessage("Las notas del producto deben ser texto"),
  body("products.*.party")
    .optional({ nullable: true })
    .isArray()
    .withMessage("party del producto debe ser un arreglo"),

  body("party")
    .optional({ nullable: true })
    .isArray()
    .withMessage("party debe ser un arreglo"),

  body("itinerary")
    .optional({ nullable: true })
    .isArray()
    .withMessage("itinerary debe ser un arreglo"),
  body("itinerary.*")
    .isObject()
    .withMessage("Cada elemento de itinerary debe ser un objeto"),
  body("itinerary.*.name")
    .isString()
    .withMessage("name de itinerary debe ser texto")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("name de itinerary es obligatorio")
    .isLength({ max: 50 })
    .withMessage("name de itinerary no puede exceder 50 caracteres"),
  body("itinerary.*.description")
    .isString()
    .withMessage("description de itinerary debe ser texto"),
  body("itinerary.*.reminder")
    .optional({ nullable: true })
    .isString()
    .withMessage("reminder de itinerary debe ser texto"),
  body("itinerary.*.date")
    .optional(optional)
    .isISO8601({ strict: true })
    .withMessage("date de itinerary debe ser ISO 8601 válida"),

  body("reminders")
    .optional({ nullable: true })
    .isArray()
    .withMessage("reminders debe ser un arreglo"),
  body("reminders")
    .optional({ nullable: true })
    .custom(uniqueOptionalIds)
    .withMessage("reminders no puede contener ids repetidos"),

  body("payments")
    .optional({ nullable: true })
    .isArray()
    .withMessage("payments debe ser un arreglo"),
  body("payments")
    .optional({ nullable: true })
    .custom(uniqueOptionalIds)
    .withMessage("payments no puede contener ids repetidos"),

  ...partyMemberValidators("party.*"),
  ...partyMemberValidators("products.*.party.*"),
  ...nestedReminderValidators(),
  ...nestedPaymentValidators(),
];

function proposalOptionValidators(path: string, flag: string) {
  return [
    body(flag).optional().isBoolean({ strict: true }),
    body(path).optional().isArray(),
    body(`${path}.*`).isObject({ strict: true }),
    body(`${path}.*.description`).optional().isString().bail().isLength({ max: 400 }),
    body(`${path}.*.total`).optional({ checkFalsy: true })
      .isDecimal({ decimal_digits: "0,2" })
      .custom((value) => Math.abs(Number(value)) < 1_000_000_000_000),
    body(`${path}.*.products`).optional().isArray(),
    body(`${path}.*.products.*`).isObject({ strict: true }).bail()
      .custom((product) => {
        if (!product.productId && !product.product?.id) throw new Error("productId or product.id is required");
        if (product.productId && product.product?.id && product.productId !== product.product.id) {
          throw new Error("productId and product.id must match");
        }
        if (product.party !== undefined || product.newParty !== undefined || product.partyNumber !== undefined) {
          throw new Error("Extras and variations products do not accept party, newParty or partyNumber");
        }
        return true;
      }),
    body(`${path}.*.products.*.productId`).optional().isUUID(),
    body(`${path}.*.products.*.product`).optional().isObject({ strict: true }),
    body(`${path}.*.products.*.product.id`).optional().isUUID(),
    ...["addAdditionalInfo", "showNotes"].map((field) =>
      body(`${path}.*.products.*.${field}`).optional().isBoolean({ strict: true })),
    ...["fromDate", "toDate", "date"].map((field) =>
      body(`${path}.*.products.*.${field}`).optional({ checkFalsy: true })
        .isISO8601({ strict: true, strictSeparator: true })),
    body(`${path}.*.products.*.notes`).optional().isString().bail().isLength({ max: 150 }),
  ];
}

function uniqueOptionalIds(items: Array<{ id?: string }>) {
  if (!Array.isArray(items)) return true;
  const ids = items.map((item) => item?.id).filter(Boolean);
  return new Set(ids).size === ids.length;
}

function nestedReminderValidators() {
  return [
    body("reminders.*.id")
      .optional(optional)
      .isUUID()
      .withMessage("El id del reminder debe ser un UUID válido"),
    body("reminders.*.name")
      .trim()
      .notEmpty()
      .withMessage("El nombre del reminder es obligatorio")
      .isLength({ max: 50 })
      .withMessage("El nombre del reminder no puede exceder 50 caracteres"),
    body("reminders.*.description")
      .optional({ nullable: true })
      .isString()
      .withMessage("La descripción del reminder debe ser texto"),
    body("reminders.*.isActive")
      .isBoolean({ strict: true })
      .withMessage("isActive del reminder debe ser booleano"),
    body("reminders.*.date")
      .isString()
      .withMessage("La fecha del reminder debe ser texto")
      .isISO8601({ strict: true })
      .withMessage("La fecha del reminder debe ser ISO 8601 válida"),
    body("reminders.*.urgency")
      .isInt()
      .withMessage("urgency del reminder debe ser un entero"),
  ];
}

function nestedPaymentValidators() {
  return [
    body("payments.*.id")
      .optional(optional)
      .isUUID()
      .withMessage("El id del payment debe ser un UUID válido"),
    body("payments.*.notes")
      .optional({ nullable: true })
      .isString()
      .withMessage("notes del payment debe ser texto")
      .isLength({ max: 50 })
      .withMessage("notes del payment no puede exceder 50 caracteres"),
    body("payments.*.payment")
      .custom((value) => {
        if (typeof value !== "number" || !Number.isFinite(value)) return false;
        if (Math.abs(value) >= 1_000_000_000_000) return false;
        return Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
      })
      .withMessage("payment debe ser un número con máximo 2 decimales"),
    body("payments.*.date")
      .isString()
      .withMessage("La fecha del payment debe ser texto")
      .isISO8601({ strict: true })
      .withMessage("La fecha del payment debe ser ISO 8601 válida"),
  ];
}

function partyMemberValidators(path: string) {
  return [
    body(`${path}.userId`)
      .optional(optional)
      .isUUID()
      .withMessage("userId de party debe ser un UUID válido"),
    body(`${path}.lastName`)
      .optional({ nullable: true })
      .isString()
      .withMessage("lastName debe ser texto")
      .isLength({ max: 50 })
      .withMessage("lastName no puede exceder 50 caracteres"),
    body(`${path}.name`)
      .optional({ nullable: true })
      .isString()
      .withMessage("name debe ser texto")
      .isLength({ max: 50 })
      .withMessage("name no puede exceder 50 caracteres"),
    body(`${path}.dob`)
      .optional(optional)
      .isISO8601({ strict: true, strictSeparator: true })
      .withMessage("dob debe tener formato YYYY-MM-DD"),
  ];
}
