import { HttpModule } from "@nestjs/axios";
import { Module } from "@nestjs/common";

import { FoodController } from "./food.controller";
import { FoodService } from "./food.service";

@Module({
  imports: [HttpModule],
  controllers: [FoodController],
  providers: [FoodService],
})
export class FoodModule {}
