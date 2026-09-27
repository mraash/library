import type { HelloMessage } from '@coorpus/rest-contract';
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { HelloMessageDto } from './hello.dto';
import { HelloService } from './hello.service';

@ApiTags('hello')
@Controller('hello')
export class HelloController {
    public constructor(private readonly helloService: HelloService) {}

    @Get()
    @ZodResponse({
        status: 200,
        description: 'The seeded hello message.',
        type: HelloMessageDto,
    })
    public getMessage(): Promise<HelloMessage> {
        return this.helloService.getMessage();
    }
}
