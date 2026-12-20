import { Module } from "@medusajs/framework/utils"
import GastronovaModuleService from "./service"

export const GASTRONOVA_MODULE = "gastronova"

export default Module(GASTRONOVA_MODULE, {
  service: GastronovaModuleService,
})
