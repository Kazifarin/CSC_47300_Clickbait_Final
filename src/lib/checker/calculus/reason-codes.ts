/** Integration-by-parts mistakes the checker can name. Each maps to vetted hint text. */
export const IBP_REASON_CODES = {
  ibp_u_dv_product: "u times the dv integrand is not the original integrand",
  ibp_du: "du is not the derivative of u",
  ibp_v: "v' is not the dv integrand",
  ibp_sign: "the integral term has the wrong sign",
  ibp_assembly: "uv - integral of v du is assembled incorrectly",
  ibp_final_antiderivative: "the final answer does not differentiate back to the integrand",
  ibp_missing_constant: "+ C is missing on an indefinite integral",
  unsupported_form: "the checker can't parse or check this form yet",
} as const;

export type IbpReasonCode = keyof typeof IBP_REASON_CODES;
