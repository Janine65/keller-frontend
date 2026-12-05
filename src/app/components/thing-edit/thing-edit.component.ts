import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { ReturnStruct } from '@models/generel';
import { Alcoholic, Food, Nonalcoholic, Nonfood, Thing, Grapes, WineType, ListElement } from '@models/things';
import { AuthService } from '@services/auth.service';
import { BackendService } from '@services/backend.service';
import { MessageService } from 'primeng/api';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { FileUploadHandlerEvent, FileUpload } from 'primeng/fileupload';
import { Observable } from 'rxjs';
import { Bind } from 'primeng/bind';
import { RadioButton } from 'primeng/radiobutton';
import { FormsModule } from '@angular/forms';
import { InputText } from 'primeng/inputtext';
import { Image } from 'primeng/image';
import { ButtonDirective } from 'primeng/button';
import { Select } from 'primeng/select';
import { NgClass } from '@angular/common';
import { DatePicker } from 'primeng/datepicker';
import { MultiSelect } from 'primeng/multiselect';
import { Checkbox } from 'primeng/checkbox';
import { Badge } from 'primeng/badge';
import { Toolbar } from 'primeng/toolbar';

@Component({
    selector: 'keller-frontend-thing-edit',
    templateUrl: './thing-edit.component.html',
    styleUrls: ['./thing-edit.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [Bind, RadioButton, FormsModule, InputText, Image, ButtonDirective, Select, NgClass, DatePicker, MultiSelect, Checkbox, Badge, Toolbar, FileUpload]
})
export class ThingEditComponent {
  private backendService = inject(BackendService);
  private messageService = inject(MessageService);
  private authService = inject(AuthService);
  ref = inject(DynamicDialogRef);
  conf = inject(DynamicDialogConfig);


  thing: Thing = new Thing();
  alcoholic: Alcoholic = new Alcoholic();
  food: Food = new Food();
  nonalcoholic: Nonalcoholic = new Nonalcoholic();
  nonfood: Nonfood = new Nonfood();

  isLoading = true;
  grapes = Grapes;
  wineType = WineType

  countries: ListElement[] = [];
  selectedCountry: ListElement | undefined;


  constructor() {
      this.countries = [
        { name: 'Australia', code: 'au' },
        { name: 'Brazil', code: 'br' },
        { name: 'France', code: 'fr' },
        { name: 'Germany', code: 'de' },
        { name: 'Hungaria', code: 'hu' },
        { name: 'Italy', code: 'it' },
        { name: 'Spain', code: 'es' },
        { name: 'South Africa', code: 'sa' },
        { name: 'Switzerland', code: 'ch' },
        { name: 'United States', code: 'us' }
    ];

    if (this.conf.data) {

      this.thing = this.conf.data;

      if (this.thing.id && this.thing.id > 0) {
        switch (this.thing.thing_type) {
          case 'alcoholic':
            this.backendService.getOneAlcoholic(this.thing.id).subscribe({
              next: (retCode) => {
                this.alcoholic = retCode.data as Alcoholic;
                this.selectedCountry = this.countries.find(cc => cc.code == this.alcoholic.country);
                this.alcoholic.year_date = this.alcoholic.year ? new Date(this.alcoholic.year,1,1) : undefined;
                this.isLoading = false;
              }
            });
            break;

          case 'food':
            this.backendService.getOneFood(this.thing.id).subscribe({
              next: (retCode) => {
                this.food = retCode.data as Food;
                this.isLoading = false;
              }
            });
            break;

          case 'nonalcoholic':
            this.backendService.getOneNonalcoholic(this.thing.id).subscribe({
              next: (retCode) => {
                this.nonalcoholic = retCode.data as Nonalcoholic;
                this.isLoading = false;
              }
            });
            break;

          case 'nonfood':
            this.backendService.getOneNonfood(this.thing.id).subscribe({
              next: (retCode) => {
                this.nonfood = retCode.data as Nonfood;
                this.isLoading = false;
              }
            });
            break;

          default:
            break;
        }

      }
    }
  }

  onSave() {    
    let obs: Observable<ReturnStruct> = new Observable<ReturnStruct>()
    switch (this.thing.thing_type) {
      case 'alcoholic':
        this.alcoholic.thing_type = this.thing.thing_type;
        this.alcoholic.levels = this.thing.levels;
        if (this.alcoholic.name == undefined || this.alcoholic.name.length == 0) {
          this.messageService.add({closable: true, detail: 'Name must not be empty', key: 'error', sticky: true, summary: 'Must-Field empty'})
          return
        }
        if (this.alcoholic.year_date)
          this.alcoholic.year = this.alcoholic.year_date.getFullYear()
        if (this.selectedCountry)
          this.alcoholic.country = this.selectedCountry.code;
        if (this.thing.id == undefined || this.thing.id == 0) {
          this.alcoholic.id = undefined;
          this.alcoholic.userid = this.authService.userValue.id;
          obs = this.backendService.insertAlcoholic(this.alcoholic);
        }
        else {
          this.alcoholic.userid = this.authService.userValue.id;
          obs = this.backendService.updateAlcoholic(this.alcoholic)
        }
        break;
      case 'food':
        this.food.thing_type = this.thing.thing_type;
        this.food.levels = this.thing.levels;
        if (this.food.name == undefined || this.food.name.length == 0) {
          this.messageService.add({closable: true, detail: 'Name must not be empty', key: 'error', sticky: true, summary: 'Must-Field empty'})
          return
        }
        if (this.thing.id == undefined || this.thing.id == 0) {
          this.food.id = undefined;
          this.food.userid = this.authService.userValue.id;
          obs = this.backendService.insertFood(this.food);
        }
        else {
          this.food.userid = this.authService.userValue.id;
          obs = this.backendService.updateFood(this.food)
        }
        break;
      case 'nonalcoholic':
        this.nonalcoholic.thing_type = this.thing.thing_type;
        this.nonalcoholic.levels = this.thing.levels;
        if (this.nonalcoholic.name == undefined || this.nonalcoholic.name.length == 0) {
          this.messageService.add({closable: true, detail: 'Name must not be empty', key: 'error', sticky: true, summary: 'Must-Field empty'})
          return
        }
        if (this.thing.id == undefined || this.thing.id == 0) {
          this.nonalcoholic.id = undefined;
          this.nonalcoholic.userid = this.authService.userValue.id;
          obs = this.backendService.insertNonalcoholic(this.nonalcoholic);
        }
        else {
          this.nonalcoholic.userid = this.authService.userValue.id;
          obs = this.backendService.updateNonalcoholic(this.nonalcoholic)
        }
        break;
      case 'nonfood':
        this.nonfood.thing_type = this.thing.thing_type;
        this.nonfood.levels = this.thing.levels;
        if (this.nonfood.name == undefined || this.nonfood.name.length == 0) {
          this.messageService.add({closable: true, detail: 'Name must not be empty', key: 'error', sticky: true, summary: 'Must-Field empty'})
          return
        }
        if (this.thing.id == undefined || this.thing.id == 0) {
          this.nonfood.id = undefined;
          this.nonfood.userid = this.authService.userValue.id;
          obs = this.backendService.insertNonfood(this.nonfood);
        }
        else {
          this.nonfood.userid = this.authService.userValue.id;
          obs = this.backendService.updateNonfood(this.nonfood)
        }
        break;
      default:
        break;
    }
    obs.subscribe({
      next: (retData) => {
        this.thing = retData.data as Thing;
        this.ref.close(this.thing)
      }
    })

  }

  onCancel() {
    this.ref.close()
  }

  loadPhoto(event: FileUploadHandlerEvent) {
    const reader = new FileReader();
    reader.onload = () => {
        if (typeof reader.result !== 'string') {
          this.messageService.add({closable: true, detail: 'Could not read photo', key: 'error', sticky: true, summary: 'Photo error'});
          return;
        }
        switch (this.thing.thing_type) {
          case 'alcoholic': {
            this.alcoholic.photo = reader.result;
            break;
          }
          case 'nonalcoholic': {
            this.nonalcoholic.photo = reader.result;
            break;
          }
          case 'food': {
            this.food.photo = reader.result;
            break;
          }
          case 'nonfood': {
            this.nonfood.photo = reader.result;
            break;
          }
        }
    }
    reader.onerror = () => {
      this.messageService.add({closable: true, detail: 'Could not read photo', key: 'error', sticky: true, summary: 'Photo error'});
    };
    reader.readAsDataURL(event.files[0]);
  }
}
