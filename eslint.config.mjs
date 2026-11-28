import config from "eslint-config-next/core-web-vitals";
const rules = [...config, { ignores: [".next/**", ".runtime/**", "test-results/**", "next-env.d.ts"] }];
export default rules;