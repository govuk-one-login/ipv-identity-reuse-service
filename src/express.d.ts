import "express";

declare global {
  namespace Express {
    interface Request {
      session?: {
        sessionId?: string;
        csrfToken?: string;
      };
    }
    interface Locals {
      cspNonce?: string;
      sessionId?: string;
    }
  }
}

declare module "node:http" {
  interface ServerResponse {
    locals: Express.Locals;
  }
}

declare module "http" {
  interface ServerResponse {
    locals: Express.Locals;
  }
}
