import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { AppController } from "./app.controller";
import { envConfiguration } from "./common/config/env.config";
import { AuthModule } from "./modules/auth/auth.module";
import { EventModule } from "./modules/event/event.module";
import { FoodModule } from "./modules/food/food.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [envConfiguration] }),
    EventModule,
    AuthModule,
    FoodModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
