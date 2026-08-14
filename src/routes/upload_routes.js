import { Router } from "express";
import {
  upload_multiple,
  upload_single,
} from "../controllers/upload_controller.js";
import {
  authenticate,
  require_password_change_complete,
} from "../middlewares/auth_middleware.js";
import {
  requireAnyPermission,
  requirePermission,
} from "../middlewares/authorization_middleware.js";
import { upload } from "../middlewares/upload_middleware.js";

export const upload_router = Router();

upload_router.post(
  "/single",
  /*
    #swagger.tags = ["Uploads"]
    #swagger.summary = "Upload one file"
    #swagger.security = [{ "bearerAuth": [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["file"],
            properties: { file: { type: "string", format: "binary" } }
          }
        }
      }
    }
  */
  authenticate,
  require_password_change_complete,
  requirePermission("file:upload"),
  upload.single("file"),
  upload_single,
);

upload_router.post(
  "/multiple",
  /*
    #swagger.tags = ["Uploads"]
    #swagger.summary = "Upload as many as five files"
    #swagger.security = [{ "bearerAuth": [] }]
    #swagger.requestBody = {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["files"],
            properties: {
              files: {
                type: "array",
                maxItems: 5,
                items: { type: "string", format: "binary" }
              }
            }
          }
        }
      }
    }
  */
  authenticate,
  require_password_change_complete,
  requireAnyPermission("file:upload", "file:manage"),
  upload.array("files", 5),
  upload_multiple,
);
