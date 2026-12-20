import { MedusaService } from "@medusajs/framework/utils"
import {
  AuthSession,
  ClientProfile,
  MouldCompatibility,
  OrderRecord,
  OrderStatusEvent,
  PasswordResetToken,
} from "./models"

/**
 * GastroNova custom data module. `MedusaService` generates the CRUD methods
 * (listClientProfiles, createOrderRecords, updateOrderRecords, ...).
 */
class GastronovaModuleService extends MedusaService({
  ClientProfile,
  OrderRecord,
  OrderStatusEvent,
  MouldCompatibility,
  AuthSession,
  PasswordResetToken,
}) {}

export default GastronovaModuleService
