import {
  Body, Controller, Delete, Get, Param, ParseBoolPipe, ParseIntPipe, Patch, Post, Query,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Audit } from '../../common/decorators/audit.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { CatalogService } from './catalog.service';
import { CreateServiceDto, ServicesQueryDto, UpdateServiceDto } from './dto/service.dto';

@Controller('services')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  findAll(@Query() q: ServicesQueryDto) {
    return this.catalog.findAll(q);
  }

  @Get('categories')
  categories() {
    return this.catalog.categories();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.catalog.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN)
  @Audit('service.create')
  create(@Body() dto: CreateServiceDto) {
    return this.catalog.create(dto);
  }

  @Post('bulk-import')
  @Roles(Role.ADMIN)
  @Audit('service.bulk-import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1024 * 1024 } }))
  bulkImport(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Query('dryRun', new ParseBoolPipe({ optional: true })) dryRun = true,
  ) {
    return this.catalog.bulkImport(file?.buffer, dryRun);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @Audit('service.update')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateServiceDto) {
    return this.catalog.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @Audit('service.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.catalog.remove(id);
  }
}
